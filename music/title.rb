# Title screen: relaxed and sunny. 16 bars that loop.
use_bpm 112

chords = [
  chord(:c3, :major), chord(:a2, :minor), chord(:f2, :major), chord(:g2, :major),
  chord(:c3, :major), chord(:e2, :minor), chord(:f2, :major), chord(:g2, :major),
  chord(:f2, :major), chord(:g2, :major), chord(:e2, :minor), chord(:a2, :minor),
  chord(:d3, :minor), chord(:g2, :major), chord(:c3, :major), chord(:g2, :major),
]
melody = [
  "g4:.5 c5:.5 e5:1 d5:.5 e5:.5 g5:1",
  "e5:1.5 d5:.5 c5:1 a4:1",
  "a4:.5 c5:.5 f5:1 e5:.5 d5:.5 c5:1",
  "d5:2 r:1 g4:1",
  "g4:.5 c5:.5 e5:1 d5:.5 e5:.5 c6:1",
  "b5:1.5 g5:.5 e5:1 g5:1",
  "a5:.5 g5:.5 f5:1 e5:.5 f5:.5 a5:1",
  "g5:3 r:1",
  "a5:1 f5:.5 a5:.5 c6:1 a5:1",
  "b5:1 g5:.5 b5:.5 d6:1 b5:1",
  "g5:1 e5:.5 g5:.5 b5:1 g5:1",
  "a5:1.5 e5:.5 c5:1 e5:1",
  "f5:.5 e5:.5 d5:1 f5:1 a5:1",
  "g5:.5 f5:.5 d5:1 b4:1 d5:1",
  "e5:1 c5:.5 e5:.5 g5:1 e5:1",
  "d5:2 b4:1 g4:1",
]
check_bars melody

in_thread do
  with_fx :echo, phase: 0.75, decay: 2, mix: 0.12 do
    PASSES.times do
      parse_line(melody.join(" ")).each do |note, beats|
        if note
          synth :pulse, note: note, pulse_width: 0.25, attack: 0.01,
                        sustain: beats * 0.45, release: beats * 0.45,
                        cutoff: 94, amp: 0.44
          synth :kalimba, note: note, amp: 1.15
        end
        sleep beats
      end
    end
  end
end

in_thread do
  PASSES.times do
    chords.each do |notes|
      # Bouncy bass: root, fifth, root, octave.
      [0, 7, 0, 12].each do |interval|
        synth :tri, note: notes[0] + interval, sustain: 0.35, release: 0.2, amp: 0.5
        sleep 1
      end
    end
  end
end

in_thread do
  PASSES.times do
    chords.each do |notes|
      [0, 1, 2, 1, 0, 1, 2, 1].each do |step|
        synth :pulse, note: notes[step] + 24, pulse_width: 0.5, release: 0.2,
                      cutoff: 85, amp: 0.09, pan: step.even? ? -0.35 : 0.35
        sleep 0.5
      end
    end
  end
end

PASSES.times do
  chords.length.times do |bar|
    kick 0.7
    sleep 0.5
    hat 0.6
    sleep 0.5
    snare 0.4
    sleep 0.5
    hat 0.6
    sleep 0.5
    kick 0.7
    sleep 0.5
    bar % 4 == 3 ? kick(0.5) : hat(0.6)
    sleep 0.5
    snare 0.4
    sleep 0.5
    hat
    sleep 0.5
  end
end
