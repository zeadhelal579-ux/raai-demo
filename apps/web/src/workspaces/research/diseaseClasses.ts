/**
 * The classes a labeler can assign, in the order the keys 1–9 select them.
 * The English `value` is what the API stores; `key` picks the translation
 * (`labeling.diseases.<key>`).
 */
export const DISEASE_CLASSES = [
  { value: "Healthy", key: "healthy" },
  { value: "Lameness", key: "lameness" },
  { value: "Lesion", key: "lesion" },
  { value: "Eye Infection", key: "eyeInfection" },
  { value: "Bloat", key: "bloat" },
  { value: "Poor BCS", key: "poorBcs" },
  { value: "Nose Discharge", key: "noseDischarge" },
  { value: "Other", key: "other" },
] as const;
