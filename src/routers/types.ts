export interface Screen {
  key: string;
  group: string;
  label: string;
  hint: string;
  path: string;
  required: string[];
  optional: string[];
  states: string[];
  next: string[];
}
