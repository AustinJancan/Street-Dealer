--!strict
-- Street Dealer: shared data for the Roblox port.
-- Exported from the web build so both share one source of truth for circuits,
-- drivers, items and the star ladders. Regenerate rather than hand-editing.

local Data = {}

Data.circuits = {
  {
    index = 0,
    name = "Frostbite Pass",
    spec = "SLICK · COLD",
    zones = {
      {
        from = 360,
        to = 540,
        kind = "ice"
      }
    }
  },
  {
    index = 1,
    name = "Coral Cay",
    spec = "WIDE · BRIGHT",
    zones = {
      {
        from = 360,
        to = 540,
        kind = "ice"
      }
    }
  },
  {
    index = 2,
    name = "Neon Heights",
    spec = "TIGHT · TECH",
    zones = {
      {
        from = 300,
        to = 440,
        kind = "boost"
      }
    }
  },
  {
    index = 3,
    name = "Harvest Loop",
    spec = "LONG · DUSTY",
    zones = {
      {
        from = 470,
        to = 630,
        kind = "alley"
      }
    }
  },
  {
    index = 4,
    name = "Redrock Run",
    spec = "LONG · HOT",
    zones = {
      {
        from = 620,
        to = 760,
        kind = "mud"
      }
    }
  },
  {
    index = 5,
    name = "Midnight Grid",
    spec = "TIGHT · GLOW",
    zones = {
      {
        from = 520,
        to = 660,
        kind = "wind"
      }
    }
  },
  {
    index = 6,
    name = "Paradise Cove",
    spec = "WIDE · SANDY",
    zones = {
      {
        from = 300,
        to = 430,
        kind = "chicane"
      }
    }
  },
  {
    index = 7,
    name = "Sunset Blvd",
    spec = "FLAT · FAST",
    zones = {
      {
        from = 420,
        to = 560,
        kind = "boost"
      }
    }
  },
  {
    index = 8,
    name = "Canopy Run",
    spec = "TIGHT · GREEN",
    zones = {
      {
        from = 200,
        to = 380,
        kind = "boost"
      }
    }
  },
  {
    index = 9,
    name = "Caldera",
    spec = "LONG · HOT",
    zones = {
      {
        from = 500,
        to = 640,
        kind = "mud"
      }
    }
  },
  {
    index = 10,
    name = "Moonshot",
    spec = "WIDE · SILENT",
    zones = {
      {
        from = 380,
        to = 520,
        kind = "wind"
      }
    }
  },
  {
    index = 11,
    name = "Rainline",
    spec = "FAST · WET",
    zones = {
      {
        from = 260,
        to = 470,
        kind = "lunar"
      }
    }
  }
}

Data.drivers = {
  {
    index = 0,
    name = "Vex",
    accent = "#b98cff"
  },
  {
    index = 1,
    name = "Trip",
    accent = "#3fe0d0"
  },
  {
    index = 2,
    name = "Foreign",
    accent = "#c5fa4b"
  },
  {
    index = 3,
    name = "Puff",
    accent = "#ff6b8a"
  },
  {
    index = 4,
    name = "Tiger",
    accent = "#b6ff3d"
  },
  {
    index = 5,
    name = "Beanie",
    accent = "#a06bff"
  },
  {
    index = 6,
    name = "Smoke",
    accent = "#ff4d3d"
  },
  {
    index = 7,
    name = "Jinx",
    accent = "#3fe0d0"
  },
  {
    index = 8,
    name = "Sky",
    accent = "#4aa8ff"
  },
  {
    index = 9,
    name = "Freddy",
    accent = "#b06bff"
  },
  {
    index = 10,
    name = "Rook",
    accent = "#8dff5e"
  },
  {
    index = 11,
    name = "Zed",
    accent = "#7ef0ff"
  }
}

Data.rivals = {
  {
    name = "TokeBoi",
    colour = "#ff6b6b"
  },
  {
    name = "BlazeRider",
    colour = "#b078ff"
  },
  {
    name = "NightOwl",
    colour = "#5fe0f2"
  },
  {
    name = "Mossback",
    colour = "#9ef07b"
  },
  {
    name = "Sundown",
    colour = "#ffb066"
  }
}

Data.items = {
  {
    id = "canister",
    name = "LEAF CANISTER",
    colour = "#7dff9b"
  },
  {
    id = "shell",
    name = "RED SHELL",
    colour = "#ff7b6b"
  },
  {
    id = "banana",
    name = "BANANA PEEL",
    colour = "#ffd166"
  },
  {
    id = "nitro",
    name = "NITRO TANK",
    colour = "#69f6ff"
  },
  {
    id = "shield",
    name = "DEFLECTOR SHIELD",
    colour = "#7fe4ff"
  },
  {
    id = "oil",
    name = "OIL SLICK",
    colour = "#6b6f86"
  },
  {
    id = "star",
    name = "OVERDRIVE",
    colour = "#ffd166"
  },
  {
    id = "barry",
    name = "BULLET BARRY",
    colour = null
  },
  {
    id = "homing",
    name = "HOMING ROCKET",
    colour = "#ff9f43"
  },
  {
    id = "shock",
    name = "SHOCK BLAST",
    colour = "#8ce9ff"
  }
}

Data.constants = {
  lapLength = 1200,
  driftTiers = {25, 55, 85},
  driftPush = {10, 16, 22},
  driftFrames = {24, 40, 60},
  driverUnlock = {4, 8, 12, 16, 20, 24, 28, 32, 36},
  circuitUnlock = {0, 0, 3, 3, 6, 6, 10, 10, 14, 14, 18, 24}
}

return Data
