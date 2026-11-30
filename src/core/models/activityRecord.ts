// UC web "Consultar actividades físicas" (UC_201): una actividad con los datos de
// quien la hizo. Sin identificadores internos, correo ni contraseña.
export interface IActivityRecord {
  userCode: string;
  firstname: string;
  surname: string;
  lastname: string;
  gender: string | null;
  /** AAAA-MM-DD */
  dateOfBirth: string | null;
  /** La de hoy, no la que se tenía al hacer la actividad. */
  age: number | null;
  /** SaludULV.MemberType: Employee o Student. */
  memberType: string | null;
  groupID: number | null;
  groupName: string | null;
  /** ISO 8601 con desfase: la hora local del teléfono. */
  registeredAt: string;
  durationMs: number;
  caloriesBurned: number;
  /** Metros. */
  distance: number;
  /** min/km */
  avgPace: number;
  /** Metros. */
  elevationGain: number;
  /** pasos/min */
  avgCadence: number;
  heartRate: number | null;
  /** Solo caminata. */
  steps?: number;
  avgSteps?: number;
  recordingMode?: "manual" | "automatic";
  /** m/s. Running y ciclismo: máxima y promedio. */
  speed?: number;
  avgSpeed?: number;
  /** m/km. Solo ciclismo. */
  avgElevationGain?: number;
}
