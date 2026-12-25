#!/usr/bin/env ruby

# Renders the music and sound effects from their Sonic Pi code.
# Usage: ruby music/render.rb [NAME...]
#
# Needs the Sonic Pi source code for its synths (SONIC_PI_ROOT), ffmpeg, and
# SuperCollider: apt install supercollider-server sc3-plugins-server

require "open3"
require "tmpdir"

SONIC_PI_ROOT = ENV.fetch("SONIC_PI_ROOT", File.expand_path("~/git/sonic-pi"))
$LOAD_PATH.unshift(File.join(SONIC_PI_ROOT, "app/server/ruby/lib"))
require_relative "score"

OUTPUT_DIR = File.expand_path("../src/assets/audio", __dir__)
SAMPLE_RATE = 48_000
LEAD_IN = 0.1
# Extra audio on both sides of a loop, so MP3 padding never ends up inside it.
LOOP_MARGIN = 0.25

# `loudness` is LUFS for loops and the peak in dB for effects.
Piece = Struct.new(:name, :source, :constants, :loop_seconds, :effect_seconds, :loudness)

def loop_piece(name, source, bpm:, bars:, loudness:, danger: false)
  Piece.new(name, source, { "PASSES" => 3, "DANGER" => danger }, bars * 4 * 60.0 / bpm, nil, loudness)
end

def effect(name, seconds, peak:)
  Piece.new(name, "sounds.rb", { "SOUND" => name }, nil, seconds, peak)
end

PIECES = [
  loop_piece("title", "title.rb", bpm: 112, bars: 16, loudness: -18),
  loop_piece("match", "match.rb", bpm: 144, bars: 32, loudness: -18),
  loop_piece("danger", "match.rb", bpm: 144, bars: 32, loudness: -17, danger: true),
  effect("swap", 0.15, peak: -18),
  effect("pop", 0.2, peak: -10),
  effect("thud", 0.45, peak: -7),
  effect("countdown", 0.35, peak: -9),
  effect("go", 0.6, peak: -7),
  effect("win", 1.8, peak: -5),
  effect("lose", 1.9, peak: -6),
]

def run(*command, environment: {})
  output, status = Open3.capture2e(environment, *command)
  abort output unless status.success?
  output
end

def ffmpeg(*arguments)
  run("ffmpeg", "-hide_banner", "-y", *arguments)
end

def render(piece, wav)
  music = ["common.rb", piece.source].map { |file| File.read(File.join(__dir__, file)) }.join("\n")
  code = piece.constants.reduce(music) { |text, (name, value)| text.gsub(/\b#{name}\b/, value.inspect) }
  duration = LEAD_IN + (piece.loop_seconds ? piece.loop_seconds * 2 : piece.effect_seconds) + 1
  score = "#{wav}.osc"
  File.binwrite(score, Score.new(code, start: LEAD_IN).to_osc(duration))
  # Small blocks start notes at the right sample, give or take a third of a millisecond.
  run(
    ENV.fetch("SCSYNTH", "scsynth"), "-N", score, "_", wav, SAMPLE_RATE.to_s, "WAV", "int24",
    "-o", "2", "-z", "16", "-m", "262144", "-w", "512",
    environment: { "SC_SYNTHDEF_PATH" => File.join(SONIC_PI_ROOT, "etc/synthdefs/compiled") }
  )
end

def encode(piece, wav)
  if piece.loop_seconds
    # The second pass also has the ringing notes from the end of the first.
    from = LEAD_IN + piece.loop_seconds - LOOP_MARGIN
    trim = "atrim=#{from}:#{from + piece.loop_seconds + 2 * LOOP_MARGIN}"
    measured = ffmpeg("-i", wav, "-af", "#{trim},ebur128", "-f", "null", "-").scan(/I:\s+(-?[\d.]+) LUFS/).last[0]
  else
    finish = LEAD_IN + piece.effect_seconds
    trim = "atrim=#{LEAD_IN}:#{finish},afade=t=out:st=#{finish - 0.03}:d=0.03"
    measured = ffmpeg("-i", wav, "-af", "#{trim},volumedetect", "-f", "null", "-")[/max_volume: (-?[\d.]+) dB/, 1]
  end
  filter = "#{trim},volume=#{piece.loudness - measured.to_f}dB,alimiter=limit=0.9:level=false,asetpts=PTS-STARTPTS"
  target = File.join(OUTPUT_DIR, "#{piece.name}.mp3")
  ffmpeg("-i", wav, "-af", filter, "-c:a", "libmp3lame", "-b:a", "112k", target)
  puts "#{target} (#{File.size(target) / 1024} kB)"
end

pieces = ARGV.empty? ? PIECES : PIECES.select { |piece| ARGV.include?(piece.name) }
abort "Unknown name. Choose from: #{PIECES.map(&:name).join(", ")}" if pieces.empty?

Dir.mktmpdir do |directory|
  pieces.each do |piece|
    wav = File.join(directory, "#{piece.name}.wav")
    render(piece, wav)
    encode(piece, wav)
  end
end
