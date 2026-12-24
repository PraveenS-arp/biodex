export const mockIdentifyResponses = [
  {
    status: "identified",
    topPredictions: [
      { speciesId: "danaus_chrysippus", commonName: "Plain Tiger Butterfly", confidence: 0.94 },
      { speciesId: "papilio_demoleus", commonName: "Lime Swallowtail", confidence: 0.04 },
      { speciesId: "papilio_polytes", commonName: "Common Mormon Butterfly", confidence: 0.02 },
    ],
    details: {
      scientificName: "Danaus chrysippus",
      rarity: "Common",
      safety: "Harmless",
      regions: ["India", "Sri Lanka", "Pakistan", "Africa", "Southeast Asia"],
      habitat: "Open lawns, gardens, roadsides, fields, and coastal scrub.",
      fallbackSummary:
        "One of India's most recognizable orange-and-black butterflies, often fluttering lazily around sunlit lawns and milkweed plants. Harmless to observe.",
    },
    gradCamImage: null,
  },
  {
    status: "identified",
    topPredictions: [
      { speciesId: "apis_dorsata", commonName: "Giant Honey Bee", confidence: 0.86 },
      { speciesId: "apis_cerana", commonName: "Indian Honey Bee", confidence: 0.09 },
      { speciesId: "vespa_tropica", commonName: "Greater Banded Hornet", confidence: 0.03 },
    ],
    details: {
      scientificName: "Apis dorsata",
      rarity: "Common",
      safety: "Caution",
      regions: ["India", "Sri Lanka", "Nepal", "Southeast Asia"],
      habitat: "Tall trees, urban apartment ledges, cliffs, and parks.",
      fallbackSummary:
        "A large wild honey bee that forms exposed open-air combs. Calm while foraging individually, but defends its nest aggressively if disturbed.",
    },
    gradCamImage: null,
  },
  {
    status: "identified",
    topPredictions: [
      { speciesId: "vespa_tropica", commonName: "Greater Banded Hornet", confidence: 0.88 },
      { speciesId: "polistes_wattii", commonName: "Indian Paper Wasp", confidence: 0.09 },
      { speciesId: "amata_polymorpha", commonName: "Wasp Moth", confidence: 0.02 },
    ],
    details: {
      scientificName: "Vespa tropica",
      rarity: "Uncommon",
      safety: "Venomous",
      regions: ["India", "Sri Lanka", "Nepal", "Bangladesh", "Southeast Asia"],
      habitat: "Forest edges, orchards, tall trees, rural eaves, and overgrown yards.",
      fallbackSummary:
        "A large, powerful hornet with a bold yellow-orange abdominal band that delivers potent defensive stings. Keep several meters away from nests and foraging workers.",
    },
    gradCamImage: null,
  },
  {
    status: "low_confidence",
    topPredictions: [
      { speciesId: "episyrphus_balteatus", commonName: "Marmalade Hoverfly", confidence: 0.42 },
      { speciesId: "polistes_wattii", commonName: "Indian Paper Wasp", confidence: 0.35 },
      { speciesId: "vespa_tropica", commonName: "Greater Banded Hornet", confidence: 0.11 },
    ],
    details: {
      scientificName: "Uncertain",
      rarity: "Unknown",
      safety: "Caution",
      regions: ["India", "Sri Lanka"],
      habitat: "Try retaking the photo in bright light with wings and antennae clearly visible.",
      tip: "Move closer in bright, even light so wing count and antennae are clearly visible.",
      fallbackSummary:
        "Confidence is too low to tell this insect apart from a stinging look-alike. Keep a safe distance and do not handle it.",
    },
    gradCamImage: null,
  },
];

export const mockHarmless = mockIdentifyResponses[0];
export const mockCaution = mockIdentifyResponses[1];
export const mockVenomous = mockIdentifyResponses[2];
export const mockLowConfidence = mockIdentifyResponses[3];
