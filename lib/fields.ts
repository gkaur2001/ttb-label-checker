// The label fields the prototype verifies. See docs/DATA-CONTRACT.md.
// The government warning is compared against canonical text (lib/warning.ts),
// not a user-supplied value; every other field's expected value comes from the
// application form or batch file.

export const FIELDS = [
  { key: "brand_name", label: "Brand Name", userSupplied: true },
  { key: "class_type", label: "Class / Type", userSupplied: true },
  { key: "alcohol_content", label: "Alcohol Content", userSupplied: true },
  { key: "net_contents", label: "Net Contents", userSupplied: true },
  { key: "bottled_by", label: "Name & Address (Bottled By)", userSupplied: true },
  { key: "government_warning", label: "Government Health Warning", userSupplied: false },
] as const;

export type FieldKey = (typeof FIELDS)[number]["key"];

/** The fields whose expected values come from the form / batch file. */
export const USER_FIELDS = FIELDS.filter((f) => f.userSupplied);
