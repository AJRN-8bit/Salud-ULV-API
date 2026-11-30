import type { MemberInfo } from "../../../models/member.ts";
import type { IUser, User } from "../../../models/user.ts";
import type { UserFieldLimits } from "../../usecases/auth/authErrors.ts";

export interface IAuthRepo {
  registerMember(user: User, password: string): Promise<void>;
  // Alta completa (usuario + rol Member + tipo) en una sola transacción.
  registerAccount(user: User, passwordHash: string, typeID: number): Promise<void>;
  // Repara una cuenta a medias (sin rol / sin fila de miembro). No lanza.
  ensureMemberAccess(userUUID: string): Promise<void>;
  // Medidas reales de las columnas de texto de Users en la base conectada.
  getUserFieldLimits(): Promise<UserFieldLimits>;
  login(input: string): Promise<{ user: IUser; passwordHash: string } | null>;
  // Renovación de sesión: busca al usuario por su identificador (sin contraseña).
  findByUUID(userUUID: string): Promise<IUser | null>;
  setUserRole(userUUID: string): Promise<void>;

  registerMemberInfo(info: MemberInfo): Promise<void>;
  getUserRoles(userUUID: string): Promise<string[] | null>;

  setMemberTypeID(userUUID: string, type: number): Promise<void>;
  getMemberType(userUUID: string): Promise<number | null>;
  getMemberGroupID(userUUID: string): Promise<number | null>;

  findByEmail(email: string): Promise<boolean | null>;
  findByCode(code: string): Promise<boolean | null>;

  changePassword(email: string, newPw: string): Promise<boolean | null>;
  deleteAccount(email: string): Promise<void>;
}
