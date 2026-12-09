export type LegalSection = { heading: string; body: string };

export type LegalDocument = {
  path: string;
  title: string;
  summary: string;
  sections: LegalSection[];
};

export type LegalPageProps = { document: LegalDocument };
