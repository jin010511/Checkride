/* Checkride — two sample note sets.
 * They exist so a visitor can run the board in one tap. Both are plain study
 * notes written for this project; the first is the kind of material a drone
 * ground-school student keeps, the second is from an introductory psychology
 * course, to show the engine is not tied to one subject.
 */
(function (CR) {
  'use strict';

  CR.SAMPLE_DECKS = [
    {
      id: 'drone',
      title: 'Principles of flight — drone ground school',
      blurb: '13 notes on lift, drag, density altitude and rotor behaviour.',
      notes: [
        'Lift is the upward force a wing produces when air moves faster over its curved upper surface than under it, so the pressure above the wing drops below the pressure below.',
        'Induced drag increases as airspeed decreases, because the wing must hold up the same weight with a larger angle of attack.',
        'A stall happens when the angle of attack passes the critical angle, and the wing can no longer produce enough lift.',
        'Density altitude is the altitude the aircraft feels on a standard day, and it rises when temperature, humidity or field elevation increases.',
        'High density altitude reduces propeller thrust and wing lift, so takeoff distance grows and the climb rate falls.',
        'In steady level flight lift equals weight and thrust equals drag, so the four forces balance each other.',
        'Center of gravity must stay inside the envelope, because a center of gravity behind the aft limit makes the aircraft unstable in pitch.',
        'Adverse yaw is the yaw away from the turn that aileron drag causes, because the down-going aileron makes more induced drag.',
        'Translational lift is the extra lift a rotor gains when it leaves its own downwash, and it usually arrives above about 10 knots.',
        'Vortex ring state occurs in a steep descent with low airspeed, when the rotor recirculates its own wake and the aircraft sinks even at full power.',
        'A waypoint mission should keep a 20 percent battery reserve, so the aircraft can divert or hold before landing.',
        'The reserve should cover about 6 minutes of flight at cruise, and 20 percent of the battery is the usual planning figure.',
        'Battery voltage sags under load, so usable endurance is shorter than the published hover time.'
      ].join('\n')
    },
    {
      id: 'memory',
      title: 'Memory and learning — introductory psychology',
      blurb: '10 notes on retrieval, spacing, sleep and metacognition.',
      notes: [
        'Retrieval practice is the act of pulling information out of memory, and it strengthens memory more than rereading does.',
        'The testing effect means that a quiz taken after study improves later recall more than an extra study session.',
        'Spacing is the practice of spreading study sessions apart, because each gap makes the next retrieval slightly harder and more useful.',
        'Interleaving means mixing different problem types in one session, and it improves the ability to choose the right method later.',
        'Working memory holds only a few items at once, so a new idea needs to be connected to something already known.',
        'Sleep consolidates memory, because the brain replays and stabilises new patterns during slow-wave sleep.',
        'Cramming raises performance on tomorrow\u2019s test but leaves little durable memory, so it fails on later exams.',
        'Desirable difficulty is the extra effort that slows practice down and improves long-term learning.',
        'Metacognition is thinking about your own thinking, and it lets a student notice when a method is not working.',
        'A growth mindset is the belief that ability can improve with effort, which makes students retry harder problems.'
      ].join('\n')
    }
  ];
})(typeof window !== 'undefined' ? (window.CR = window.CR || {}) : (globalThis.CR = globalThis.CR || {}));
