# Sound effects. SOUND picks which one to render.
use_bpm 60

define :run_of_notes do |notes, step, length|
  notes.each do |pitch|
    synth :pulse, note: pitch, pulse_width: 0.25, release: length, cutoff: 110, amp: 0.4
    synth :tri, note: note(pitch) - 12, release: length, amp: 0.4
    sleep step
  end
end

case SOUND
when "swap"
  # Soft and low, because it plays all the time.
  synth :tri, note: :e4, release: 0.025, amp: 0.8
  sleep 0.018
  synth :tri, note: :a4, release: 0.035, amp: 0.8
when "pop"
  # The game raises the pitch for every block and chain step.
  synth :tri, note: :c5, release: 0.05, amp: 0.8
  sleep 0.025
  synth :pulse, note: :g5, pulse_width: 0.25, release: 0.075, cutoff: 98, amp: 0.4
when "thud"
  synth :fm, note: :c2, divisor: 0.5, depth: 2.2, attack: 0, release: 0.28, amp: 1
  synth :chipnoise, freq_band: 5, release: 0.11, amp: 0.3
when "countdown"
  run_of_notes [:a4], 0.1, 0.16
when "go"
  run_of_notes [:a5], 0.1, 0.45
when "win"
  run_of_notes [:c5, :e5, :g5, :c6], 0.11, 0.14
  sleep 0.08
  run_of_notes [:a5, :b5], 0.13, 0.16
  [:e5, :g5, :c6].each do |note|
    synth :pulse, note: note, pulse_width: 0.25, sustain: 0.25, release: 0.5, cutoff: 99, amp: 0.25
  end
  synth :tri, note: :c4, sustain: 0.25, release: 0.5, amp: 0.6
when "lose"
  run_of_notes [:e5, :ds5, :d5, :cs5], 0.16, 0.2
  [:a3, :c4, :e4].each do |note|
    synth :pulse, note: note, pulse_width: 0.25, sustain: 0.4, release: 0.7, cutoff: 90, amp: 0.28
  end
end
