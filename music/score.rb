# Runs the part of the Sonic Pi language that our pieces use, and writes the
# notes as a SuperCollider score instead of playing them. Rendering a score has
# no clock, so every note lands exactly where it should, however busy the
# computer is. The pieces themselves still work when pasted into Sonic Pi.
#
# Expects Sonic Pi's `app/server/ruby/lib` in the load path.

require "sonicpi/note"
require "sonicpi/chord"
require "sonicpi/synths/synthinfo"

class Score
  TIME_ARGUMENTS = %i[attack decay sustain release phase max_phase].freeze
  NOTES_GROUP = 1
  EFFECTS_GROUP = 2
  ADD_TO_HEAD = 0
  ADD_TO_TAIL = 1
  FIRST_PRIVATE_BUS = 16

  def initialize(code, start:)
    @time = start
    @seconds_per_beat = 1.0
    @output_bus = 0
    @effect_count = 0
    @last_node = 999
    @events = []
    add(0, "/g_new", NOTES_GROUP, ADD_TO_TAIL, 0, EFFECTS_GROUP, ADD_TO_TAIL, 0)
    instance_eval(code)
  end

  # The score in SuperCollider's binary format, ending at `duration` seconds.
  def to_osc(duration)
    events = @events.select { |event| event[:time] < duration }
    events << { time: duration, message: ["/c_set", 0, 0] }
    events.sort_by.with_index { |event, index| [event[:time], index] }.map do |event|
      message = encode(event[:message])
      seconds, fraction = event[:time].divmod(1)
      bundle = "#bundle\0" + [seconds, (fraction * 2**32).to_i, message.bytesize].pack("N3") + message
      [bundle.bytesize].pack("N") + bundle
    end.join
  end

  private

  # The Sonic Pi language

  def use_bpm(bpm)
    @seconds_per_beat = 60.0 / bpm
  end

  def sleep(beats)
    @time += beats * @seconds_per_beat
  end

  def define(name, &block)
    define_singleton_method(name, &block)
  end

  def in_thread
    start = @time
    yield
    @time = start
  end

  def note(name)
    SonicPi::Note.resolve_midi_note(name)
  end

  def chord(root, kind)
    SonicPi::Chord.new(root, kind).to_a
  end

  def synth(name, **arguments)
    arguments[:note] = note(arguments[:note]) if arguments[:note]
    start_node("sonic-pi-#{name}", name, NOTES_GROUP, ADD_TO_TAIL, arguments)
  end

  def with_fx(name, **arguments)
    outer_bus = @output_bus
    inner_bus = FIRST_PRIVATE_BUS + 2 * @effect_count
    @effect_count += 1
    # At the head, so that an inner effect runs before the one around it.
    start_node("sonic-pi-fx_#{name}", "fx_#{name}", EFFECTS_GROUP, ADD_TO_HEAD, { **arguments, in_bus: inner_bus })
    @output_bus = inner_bus
    yield
    @output_bus = outer_bus
  end

  # Writing the score

  def start_node(definition, name, group, position, arguments)
    defaults = SonicPi::Synths::SynthInfo.get_info(name.to_sym).arg_defaults
    times = defaults.slice(*TIME_ARGUMENTS).merge(arguments.slice(*TIME_ARGUMENTS))
    scaled = times.select { |_, value| value.is_a?(Numeric) }.transform_values { |beats| beats * @seconds_per_beat }
    values = { **arguments, **scaled, out_bus: @output_bus }
    @last_node += 1
    add(@time, "/s_new", definition, @last_node, position, group, *values.flat_map { |key, value| [key.to_s, value] })
  end

  def add(time, *message)
    @events << { time: time, message: message }
  end

  def encode((address, *arguments))
    types = arguments.map { |argument| { String => "s", Integer => "i" }.fetch(argument.class, "f") }.join
    data = arguments.zip(types.chars).map do |argument, type|
      type == "s" ? pad(argument) : [argument].pack(type == "i" ? "l>" : "g")
    end
    (pad(address) + pad(",#{types}") + data.join).b
  end

  def pad(text)
    text + "\0" * (4 - text.bytesize % 4)
  end
end
