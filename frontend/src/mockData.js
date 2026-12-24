export const mockIdentifyResponses = [
  {
    status: "identified",
    topPredictions: [
      { speciesId: "danaus_plexippus", commonName: "Monarch Butterfly", confidence: 0.94 },
      { speciesId: "danaus_chrysippus", commonName: "Plain Tiger Butterfly", confidence: 0.04 },
      { speciesId: "limenitis_archippus", commonName: "Viceroy Butterfly", confidence: 0.02 },
    ],
    details: {
      scientificName: "Danaus plexippus",
      rarity: "Common",
      safety: "Harmless",
      regions: ["North America", "Parts of Australia", "Western Europe"],
      habitat: "Open meadows, gardens, fields, and roadsides with milkweed plants.",
      fallbackSummary:
        "A distinctive orange-and-black butterfly known for its long seasonal migrations. Safe to observe up close; avoid touching its wings.",
    },
    gradCamImage: null,
  },
  {
    status: "identified",
    topPredictions: [
      { speciesId: "apis_dorsata", commonName: "Giant Honey Bee", confidence: 0.86 },
      { speciesId: "apis_cerana", commonName: "Asian Honey Bee", confidence: 0.09 },
      { speciesId: "vespa_tropica", commonName: "Greater Banded Hornet", confidence: 0.03 },
    ],
    details: {
      scientificName: "Apis dorsata",
      rarity: "Common",
      safety: "Caution",
      regions: ["South Asia", "Southeast Asia"],
      habitat: "Forests, urban trees, and high building ledges with open-air combs.",
      fallbackSummary:
        "A large honey bee that forms exposed colonies. Generally calm while foraging, but defends its nest aggressively if disturbed.",
    },
    gradCamImage: null,
  },
  {
    status: "identified",
    topPredictions: [
      { speciesId: "bungarus_caeruleus", commonName: "Common Krait", confidence: 0.88 },
      { speciesId: "lycodon_aulicus", commonName: "Common Wolf Snake", confidence: 0.09 },
      { speciesId: "dendrelaphis_tristis", commonName: "Common Bronzeback", confidence: 0.02 },
    ],
    details: {
      scientificName: "Bungarus caeruleus",
      rarity: "Uncommon",
      safety: "Venomous",
      regions: ["India", "Sri Lanka", "Pakistan", "Bangladesh"],
      habitat: "Agricultural fields, grasslands, scrub forests, and near rural homes.",
      fallbackSummary:
        "A nocturnal, highly venomous snake with thin white bands on dark scales. Keep a safe distance and never attempt to handle it.",
    },
    gradCamImage: null,
  },
  {
    status: "low_confidence",
    topPredictions: [
      { speciesId: "lycodon_aulicus", commonName: "Common Wolf Snake", confidence: 0.42 },
      { speciesId: "bungarus_caeruleus", commonName: "Common Krait", confidence: 0.35 },
      { speciesId: "calotes_versicolor", commonName: "Oriental Garden Lizard", confidence: 0.11 },
    ],
    details: {
      scientificName: "Uncertain",
      rarity: "Unknown",
      safety: "Caution",
      regions: ["South Asia"],
      habitat: "Try retaking the photo in bright light with the subject centered.",
      fallbackSummary:
        "Confidence is too low to confirm the species. Treat any unidentified wildlife with caution and keep a safe distance.",
    },
    gradCamImage: null,
  },
];

export const mockHarmless = mockIdentifyResponses[0];
export const mockCaution = mockIdentifyResponses[1];
export const mockVenomous = mockIdentifyResponses[2];
export const mockLowConfidence = mockIdentifyResponses[3];
