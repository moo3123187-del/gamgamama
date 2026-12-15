/* Tidelock Forge — story, dialogue and ending text. All narrative strings live here. */
(function () {
  "use strict";
  window.TLStory = {
    intro: {
      slides: [
        {
          kicker: "THE LANTERN",
          title: "Six nights to dawn",
          text: "The tide brings monsters to the atoll. They come for the Lantern at the centre of the forge ring. If its light goes out, the watch is lost."
        },
        {
          kicker: "THE FORGE",
          title: "Hold the ring",
          text: "You are Ines Calder, keeper of the Lantern. Strike the creatures, gather scrap on the beach and build forge machines around the ring. Hold six nights, then face the Warden Leviathan at dawn."
        }
      ]
    },
    sextant: {
      name: "SEXTANT",
      lines: {
        start: "SEXTANT online. Watch channel open. The Lantern is steady.",
        prep: [
          "Night one. Gather scrap on the beach. Press B to open the Forge and build a Surface Drill first.",
          "Night two. Needlebeaks dive at you, not the Lantern. Keep moving and cut them down.",
          "Night three. Plodders hit the Lantern hard. A Floodlight slows them down.",
          "Night four. Tiderays fire from the shallows. Your Stun Pulse erases their orbs. The ring is damp. Brace for long tides.",
          "Night five. Brinejaws charge in a straight line. Step aside, then strike while they recover.",
          "Night six. The Warden is close. Save scrap for upgrades. Strike its head only when it is beached."
        ],
        wave: "Tide inbound. Protect the Lantern.",
        builtFirst: "First machine online. The ring is holding.",
        lowLantern: "Lantern below thirty. Clear the creatures on the ring.",
        cleared: [
          "Tide one is over. Dawn is one night closer.",
          "Tide two is over. The Lantern is still burning.",
          "Tide three is over. Good work, Ines. Rest and rebuild.",
          "Tide four is over. Watch the shallows. The Warden is near.",
          "Tide five is over. One more night. Hold the ring."
        ],
        boss: "Warden Leviathan on the horizon. Dodge the orange ring. Strike its head when it is beached.",
        phase2: "Warden rising. Faster lunges and more orbs.",
        phase3: "Warden enraged. It will call the tide itself. Hold your ground.",
        bossDown: "The Warden is sinking. The tide is falling back.",
        win: "Dawn is here. The Lantern still burns. Good watch, Ines.",
        lose: "Signal lost. The Lantern is out. The tide will be back tomorrow."
      }
    },
    npcs: {
      orlov: {
        name: "Captain Vesna Orlov",
        lines: [
          "The Lantern is holding. Keep the forge warm.",
          "Every machine in the ring buys us another minute.",
          "I have seen six-night tides before. They break on a steady keeper.",
          "Rest when you can, Ines. The Forge waits for no one, but the tide can.",
          "Dawn is close. Hold the ring and the atoll is ours."
        ]
      },
      dov: {
        name: "Dov Hallan",
        lines: [
          "I hear the Warden on the radio. Low and long.",
          "Tide comes in fast tonight. Watch the west shallows.",
          "The Far Side camp is listening. Give them a good show.",
          "Glowmoths are out over the beach. That means the water is calm for now.",
          "When the Warden rises, strike only the beached head. The rest is armour."
        ]
      }
    },
    ending: {
      beats: [
        {
          who: "SEXTANT",
          title: "The tide goes still",
          text: "The Warden sinks beneath the shoal. I read no more movement in the shallows. Dawn is breaking."
        },
        {
          who: "CAPTAIN ORLOV",
          title: "The ring holds",
          text: "The Lantern is still burning, Ines. The forge is still warm. You held the watch."
        },
        {
          who: "DOV HALLAN",
          title: "A quiet morning",
          text: "I will call the Far Side camp. Six nights held. The atoll is ours again."
        }
      ]
    },
    win: {
      kicker: "DAWN BREAKS",
      title: "The Lantern holds",
      tag: "The Warden sinks beneath the tide. Six nights, and the forge is still burning."
    },
    lose: {
      lanternTitle: "The Lantern went dark",
      lanternWhy: "The tide overran the ring on night ",
      inesTitle: "Ines has fallen",
      inesWhy: "Without its keeper the Lantern gutters out on night "
    }
  };
})();
