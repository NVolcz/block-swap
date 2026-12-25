# Match: 32 driving bars that loop. DANGER renders the frantic version, which has
# the same length and harmony so the game can fade between them at any moment.
use_bpm 144

a = [:a2, :minor]
c = [:c3, :major]
d = [:d3, :minor]
e = [:e2, :major]
em = [:e2, :minor]
f = [:f2, :major]
g = [:g2, :major]
chords = [
  a, f, c, g, a, f, g, e,
  a, f, c, g, f, g, a, a,
  f, g, em, a, f, g, c, e,
  f, g, em, a, d, e, a, e,
].map { |root, kind| chord(root, kind) }

hook = [
  "a4:.5 c5:.5 e5:.75 d5:.25 c5:.5 d5:.5 e5:1",
  "f5:.75 e5:.25 c5:.5 a4:.5 c5:1.5 r:.5",
  "g4:.5 c5:.5 e5:.75 d5:.25 c5:.5 e5:.5 g5:1",
  "f5:.5 e5:.5 d5:.5 b4:.5 d5:1.5 r:.5",
]
bridge = [
  "a5:1.5 g5:.5 f5:1 c5:1",
  "g5:1.5 f5:.5 d5:1 b4:1",
  "e5:1 g5:1 b5:1 g5:1",
]
melody = hook + [
  "a4:.5 c5:.5 e5:.75 d5:.25 c5:.5 e5:.5 a5:1",
  "g5:.5 f5:.5 e5:.5 f5:.5 c5:1 a4:1",
  "b4:.5 d5:.5 g5:.75 f5:.25 e5:.5 d5:.5 b4:1",
  "gs4:.5 b4:.5 e5:.5 d5:.5 b4:1 gs4:1",
] + hook + [
  "a5:.75 g5:.25 f5:.5 c5:.5 f5:1 a5:1",
  "b5:.75 a5:.25 g5:.5 d5:.5 g5:1 b5:1",
  "c6:.5 b5:.5 a5:.5 e5:.5 a5:1 e5:1",
  "a5:2 r:1 e5:.5 g5:.5",
] + bridge + [
  "a5:1.5 e5:.5 c5:1 e5:1",
  "f5:.5 g5:.5 a5:.5 c6:.5 a5:1 f5:1",
  "g5:.5 a5:.5 b5:.5 d6:.5 b5:1 g5:1",
  "c6:1.5 b5:.5 g5:1 e5:1",
  "gs5:1 b5:1 e5:2",
] + bridge + [
  "a5:1.5 b5:.5 c6:1 a5:1",
  "f5:.5 e5:.5 d5:.5 f5:.5 a5:1 f5:1",
  "e5:.5 d5:.5 b4:.5 e5:.5 gs5:1 b5:1",
  "a5:.5 e5:.5 c5:.5 e5:.5 a5:1 c6:1",
  "b5:1 gs5:.5 e5:.5 d5:.5 b4:.5 gs4:1",
]
check_bars melody

# Lead
in_thread do
  with_fx :echo, phase: 0.75, decay: 1.5, mix: 0.14 do
    PASSES.times do
      parse_line(melody.join(" ")).each do |note, beats|
        if note && DANGER
          # Repeated sixteenths make the same tune sound urgent. The first one is
          # louder, so the tune still comes through.
          (beats / 0.25).to_i.times do |i|
            synth :pulse, note: note, pulse_width: 0.25, sustain: 0.08,
                          release: 0.22, cutoff: 103, amp: i.zero? ? 0.68 : 0.23
            sleep 0.25
          end
        else
          if note
            synth :pulse, note: note, pulse_width: 0.25, attack: 0.005,
                          sustain: beats * 0.6, release: beats * 0.3,
                          cutoff: 99, amp: 0.46
          end
          sleep beats
        end
      end
    end
  end
end

# Bass
in_thread do
  step = DANGER ? 0.25 : 0.5
  PASSES.times do
    chords.each do |notes|
      (4 / step).to_i.times do |i|
        high = DANGER ? i % 4 >= 2 : i.odd?
        octave = high ? 12 : 0
        synth :tri, note: notes[0] + octave, sustain: step * 0.5,
                    release: step * 0.4, amp: 0.58
        synth :pulse, note: notes[0] + octave, release: step * 0.7,
                      cutoff: 75, amp: 0.16
        sleep step
      end
    end
  end
end

# Arpeggio
in_thread do
  PASSES.times do
    chords.each_with_index do |notes, bar|
      # Thinner when the hook returns, to give it some air.
      is_sparse = !DANGER && (8..11).cover?(bar)
      16.times do |i|
        unless is_sparse && i.odd?
          synth :pulse, note: notes[i % 3] + 24, pulse_width: 0.5,
                        release: 0.12, cutoff: 86, amp: DANGER ? 0.065 : 0.055,
                        pan: i.even? ? -0.4 : 0.4
        end
        sleep 0.25
      end
    end
  end
end

# Drums, one character per sixteenth
in_thread do
  beat = DANGER ? "k.hhs.hhk.hhs.hh" : "k.h.s.h.k.k.s.h."
  fill = DANGER ? "k.sskksskksssSSS" : "k.h.s.h.k.s.s.ss"
  PASSES.times do
    chords.length.times do |bar|
      (bar % 8 == 7 ? fill : beat).each_char do |hit|
        case hit
        when "k" then kick
        when "s" then snare 0.8
        when "S" then snare 0.95
        when "h" then hat
        end
        sleep 0.25
      end
    end
  end
end

sleep PASSES * chords.length * 4
