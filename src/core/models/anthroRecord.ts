// UC-301 (web): un registro antropométrico con los datos de su dueño que ve el
// administrador. Sin UUID de usuario, correo ni contraseña.
export interface IAnthroRecord {
  anthropometricID: string;
  userCode: string;
  firstname: string;
  surname: string;
  lastname: string;
  gender: string | null;
  /** AAAA-MM-DD */
  dateOfBirth: string | null;
  /** Edad actual de la persona, no la que tenía al registrar. */
  age: number | null;
  /** SaludULV.MemberType: Employee o Student. */
  memberType: string | null;
  groupID: number | null;
  groupName: string | null;
  /** cm */
  height: number;
  /** kg */
  weight: number;
  /** kg; 0 = sin datos avanzados. */
  smm: number;
  /** kg */
  fatMass: number;
  /** %; 0 = sin datos avanzados. */
  bodyFatPercentage: number;
  /** kg/m² */
  bmi: number;
  /** 0 = sin datos avanzados. */
  whr: number;
  /** ISO 8601 */
  registeredAt: string;
}
