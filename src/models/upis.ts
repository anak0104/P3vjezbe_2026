export interface KolegijUpis {
  sifra: number;
  naziv: string;
  brojECTS: number;
  datumOd: string;
  datumDodavanja: string;
}

export interface StudentUpis {
  sifra: number;
  ime: string;
  prezime: string;
  jmbag: string;
  datumDodavanja: string;
  slika?: string | null;
}
