export interface LineaCtagr {
  id: string;
  nombre?: string;
  color?: string;
  text_color?: string;
}

export interface ParadaCtagr {
  id: string;
  nombre: string;
  municipio?: string;
  nucleo?: string;
  lat?: number;
  lon?: number;
  lineas?: string[];
}

export interface ProximoCtagr {
  linea: LineaCtagr;
  destino: string;
  hora: string;
  minutos: number;
  sentido?: number;
  en_ruta: boolean;
}

export interface VehiculoCtagr {
  linea: string;
  sentido: number;
  lat?: number;
  lon?: number;
  visto?: string;
}

export interface LlegadasCtagr {
  parada: ParadaCtagr;
  proximos: ProximoCtagr[];
  vehiculos: VehiculoCtagr[];
}

export interface HorarioLineaCtagr {
  linea: LineaCtagr;
  sentido: number;
  destino: string;
  nucleo: string;
  horas: string[];
  ajuste_min: number;
}

export interface HorarioCtagr {
  parada: ParadaCtagr;
  fecha: string;
  lineas: HorarioLineaCtagr[];
}
