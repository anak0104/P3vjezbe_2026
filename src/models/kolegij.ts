export interface Kolegij {
  sifra: number;
  naziv: string;
  brojECTS: number;
  datumOd: string;
}

export type KolegijDTO = Omit<Kolegij, 'sifra'>;
