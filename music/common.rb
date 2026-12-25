# Helpers that render.rb puts in front of every piece.

# Reads "a4:.5 c5:1 r:.5" as [[:a4, 0.5], [:c5, 1.0], [nil, 0.5]].
define :parse_line do |text|
  text.split.map do |entry|
    name, beats = entry.split(":")
    [name == "r" ? nil : name.to_sym, beats.to_f]
  end
end

# Fails instead of letting a miscounted bar drift out of time.
define :check_bars do |bars|
  bars.each_with_index do |bar, index|
    beats = parse_line(bar).sum { |_, length| length }
    raise "Bar #{index + 1} has #{beats} beats" unless beats == 4
  end
end

define :kick do |amp = 1|
  synth :fm, note: :c2, divisor: 0.5, depth: 2, attack: 0, release: 0.14, amp: 0.7 * amp
  synth :chipbass, note: :c2, release: 0.07, amp: 0.45 * amp
end

define :snare do |amp = 1|
  synth :chipnoise, freq_band: 10, release: 0.13, amp: 0.36 * amp
  synth :tri, note: :g3, release: 0.06, amp: 0.3 * amp
end

define :hat do |amp = 1|
  synth :chipnoise, freq_band: 15, release: 0.03, amp: 0.13 * amp
end
