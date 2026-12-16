/* Tidelock Forge — story, radio lines, creature dossiers and gear text. */
(function () {
  "use strict";
  window.TLStory = {
    title: {
      kicker: "A DEEP-SEA SURVIVAL",
      tagline: "Your ship is gone. The beacon is dark. Below the reef, three lost cores can call rescue home.",
      foot: "Original game · 3D models, sound and code bundled locally"
    },
    intro: {
      slides: [
        {
          kicker: "DAY 01 · DROP POD 7",
          title: "The forge-ship is gone",
          text: "You woke in a drop pod on a shallow reef. The hull broke apart in the storm. The pod still breathes, the fabricator still works, and the old forge beacon has no power."
        },
        {
          kicker: "THE THREE CORES",
          title: "Dive for a way home",
          text: "Three drive cores broke loose in the wrecks around the atoll: one in the Kelp Cradle, one in the Coral Reach, one in the Abyssal Rift. Bring them to the forge pedestal and light the beacon."
        },
        {
          kicker: "SEXTANT · SURVIVAL LINK",
          title: "Watch your air",
          text: "Oxygen runs out fast below the shelf. Breathe at the surface, inside the pod airlock, or at the bubble vents beside each wreck. Gather what you find. Craft at the fabricator. Scan the creatures before they bite."
        }
      ]
    },
    zones: {
      shelf: { name: "SUNLIT SHELF", tag: "Atoll shelf", line: "Sunlit shelf. The drop pod sits at the edge of the reef. Three core signals are out there." },
      kelp: { name: "KELP CRADLE", tag: "Kelp forest", line: "Kelp Cradle. Tall growth and low light. A core signal moves in the wreck ahead. Keep clear of the eels." },
      coral: { name: "CORAL REACH", tag: "Coral garden", line: "Coral Reach. Warm water, sharp eyes. Reef stalkers hunt here. The core sits in the wreck past the coral spires." },
      rift: { name: "ABYSSAL RIFT", tag: "Deep trench", line: "Abyssal Rift. Depth is high and light is low. The last core is down in the trench. Use your lamp and watch your air." },
      deep: { name: "THE DROWNED BASIN", tag: "Open deep", line: "Drowned Basin. Open water and big shapes in the blue. There is little here but salvage and teeth." }
    },
    sextant: {
      start: "SEXTANT online. Drop Pod 7 is holding. Recover three drive cores, then light the forge beacon.",
      firstResource: "Salvage logged. Good. The fabricator can turn scrap into gear. Open it when you are near the pod.",
      firstCraft: "Fabricator run complete. New gear is fitted and ready.",
      crate: "Hull crate opened. That will help.",
      notEnough: "Not enough material for that. Keep gathering.",
      predator: "Movement in the water. Predator close. Put something solid between you and it.",
      lowO2: "Oxygen low. Surface now, or find an air pocket.",
      drowning: "Oxygen gone. Get to air.",
      scannedNew: "Species logged. Your suit reads their attack pattern now.",
      scannedPred: "Dossier complete. Your suit can blunt this predator's strikes.",
      coreTaken: [
        "Core recovered. Two more signals remain.",
        "Core recovered. One more signal remains.",
        "All three cores recovered. Return to the pod and light the forge pedestal."
      ],
      coreNear: "A core signal is close. Look for the glow inside the wreck.",
      beaconNeed: "The pedestal is empty. It needs all three drive cores.",
      beaconLit: "Beacon lit. Signal is climbing. Rescue carrier is answering.",
      win: "Beacon is burning bright. Hold your position. Rescue is on the way.",
      lose: "Signal lost. Drop Pod 7 is dark."
    },
    creatures: {
      glowmoth: {
        name: "Glowmoth", role: "Harmless swarm", danger: "None",
        desc: "A fist-sized moth that drifts in glowing clouds over the kelp. It feeds on plankton and lights the way at night.",
        note: "Scan complete. The swarm ignores divers."
      },
      tideray: {
        name: "Tideray", role: "Gentle glider", danger: "None",
        desc: "A broad-winged ray that rides the currents above the reef. Its pale underside flashes when it banks.",
        note: "Scan complete. Harmless. It keeps the reef clean."
      },
      bloom_drifter: {
        name: "Bloom Drifter", role: "Drifting jelly", danger: "Mild sting",
        desc: "A huge jelly that blooms in cold water. Its trailing tendrils carry a light sting, but it moves with the current and does not hunt.",
        note: "Scan complete. Keep a little space."
      },
      gulp_eel: {
        name: "Gulp Eel", role: "Predator · Kelp Cradle", danger: "High",
        desc: "A long ribbon eel that waits in the kelp and snaps at anything that swims too close. It turns slowly and strikes fast.",
        note: "Dossier complete. Incoming eel bites are 25% weaker."
      },
      reef_stalker: {
        name: "Reef Stalker", role: "Predator · Coral Reach", danger: "High",
        desc: "A four-legged reef hunter with a hard ridge skull. It stalks, crouches, then leaps in a straight line. Swim sideways to dodge.",
        note: "Dossier complete. Incoming stalker bites are 25% weaker."
      },
      brinejaw: {
        name: "Brinejaw", role: "Predator · Abyssal Rift", danger: "Severe",
        desc: "A heavy deep-water predator with a glowing lure and a bone-crushing jaw. It charges in a line and is slow to recover.",
        note: "Dossier complete. Incoming brinejaw bites are 25% weaker."
      }
    },
    gear: {
      tank: { name: "O2 Tank", desc: "A second tank on your back. Adds 45 seconds of air." },
      fins: { name: "Swim Fins", desc: "Light carbon fins. Swim 28% faster with less drag." },
      seaglide: { name: "Seaglide", desc: "A hand-held thruster. Swim faster and boost hard with a bubble trail." },
      prod: { name: "Stun Prod", desc: "A short electric prod. Press Q to stun and hurt nearby predators." }
    },
    ending: {
      beats: [
        { kicker: "SEXTANT", title: "The forge wakes", text: "All three cores lock into the pedestal. Light climbs the old forge column, breaks the surface, and turns the dark water gold." },
        { kicker: "RESCUE CARRIER", title: "Signal locked", text: "SEXTANT: Carrier has the beacon. They are coming down through the clouds. Hold your position. You kept Drop Pod 7 alive." },
        { kicker: "DAY 01 · LAST LIGHT", title: "A way home", text: "You look back at the reef once. Three wrecks, one old forge, and a burning line of gold above the waves. The tide keeps its secrets for now." }
      ]
    },
    win: { kicker: "RESCUE SIGNAL LOCKED", title: "The beacon burns again", tag: "All three cores are home. The forge light breaks the surface and rescue is on the way." },
    lose: {
      drowned: { kicker: "SIGNAL LOST", title: "The water took you", tag: "Your oxygen ran out before you could reach air. Drop Pod 7 keeps its last reading: the beacon is still dark." },
      predator: { kicker: "SIGNAL LOST", title: "The reef takes you", tag: "A predator ended the dive. Drop Pod 7 keeps its last reading: the beacon is still dark." },
      quit: { kicker: "DIVE ENDED", title: "The pod goes quiet", tag: "You left the water. The cores are still out there." }
    }
  };
})();
