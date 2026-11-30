import { MemberInfo } from "../../../models/member.ts";
import type { IUser, IUserRegistry, User } from "../../../models/user.ts";
import type { IAuthRepo } from "../../repositories/repos/auth_repo.ts";
import type { IHashService } from "../../repositories/services/hashService_repo.ts";
import type { ITokenService } from "../../repositories/services/tokenService_repo.ts";
import type { IAuthUseCase } from "../../repositories/use-cases/auth_usecases.ts";
import { FieldTooLongError } from "./authErrors.ts";

// Caracteres invisibles que se cuelan al copiar/pegar una matrícula o un correo
// (espacio de ancho cero, marcas de dirección, BOM, espacio duro) y que hacen
// que "el dato correcto" no coincida con el guardado.
const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF\u00A0]/g;
export const normalizeIdentifier = (value: string) =>
  value.replace(INVISIBLE, "").trim();

export default class AuthUseCase implements IAuthUseCase {
  private repository: IAuthRepo;
  private hashService: IHashService;
  private tokenService: ITokenService;

  constructor(
    repository: IAuthRepo,
    hashService: IHashService,
    tokenService: ITokenService,
  ) {
    ((this.repository = repository),
      (this.hashService = hashService),
      (this.tokenService = tokenService));
  }

  async userExists(userCode: string, email: string): Promise<boolean> {
    const foundEmail = await this.repository.findByEmail(
      normalizeIdentifier(email),
    );
    const foundCode = await this.repository.findByCode(
      normalizeIdentifier(userCode),
    );

    if (foundEmail || foundCode) {
      return true;
    }

    return false;
  }

  async registerMember(
    user: User,
    password: string,
    typeID: number,
  ): Promise<void> {
    const foundEmail = await this.repository.findByEmail(user.email!);
    const foundCode = await this.repository.findByCode(user.userCode!);

    if (foundEmail || foundCode) {
      throw new Error("User already exists");
    }

    await this.assertFieldsFit(user);

    const hashedPassword = await this.hashService.hash(password);
    // password = hashedPassword; // Password change

    // Usuario + rol + tipo en una sola transacción (antes eran tres llamadas
    // sueltas y un fallo a la mitad dejaba la cuenta sin rol).
    await this.repository.registerAccount(user, hashedPassword, typeID);

    // console.log(`Use case: Making token`)
    // const token = await this.login(user.email!, password);  // uses the login method

    // console.log(`Use case token: ${token}`)

    // return token;
  }

  // Los textos largos se rechazan ANTES de tocar la base, con el campo y la
  // medida real de la columna (antes: error 500 "No fue posible crear la cuenta").
  private async assertFieldsFit(user: User): Promise<void> {
    const limits = await this.repository.getUserFieldLimits();
    const values = {
      firstname: user.firstname,
      surname: user.surname,
      lastname: user.lastname,
      email: user.email,
      userCode: user.userCode,
    } as const;
    for (const field of Object.keys(values) as (keyof typeof values)[]) {
      const max = limits[field];
      const value = values[field];
      if (max !== undefined && typeof value === "string" && value.length > max) {
        throw new FieldTooLongError(field, max);
      }
    }
  }

  async login(input: string, password: string): Promise<string | null> {
    const foundUser = await this.repository.login(normalizeIdentifier(input));
    if (!foundUser) {
      throw new Error("Invalid credentials");
    }

    const { user, passwordHash } = foundUser;

    // console.log(`In login use case: ${foundUser} ${passwordHash},`)
    // console.log(`In login use case: ${password},`)

    const validPw = await this.hashService.compare(password, passwordHash);
    if (!validPw) {
      throw new Error("Invalid credentials");
    }

    return this.issueToken(user);
  }

  // Renovación de sesión: se vuelven a leer roles, grupo y tipo de miembro de la
  // base de datos (no se copian del token anterior), así un permiso retirado no
  // se arrastra de una renovación a otra. Una cuenta eliminada no se renueva.
  async refreshSession(userUUID: string): Promise<string> {
    const user = await this.repository.findByUUID(userUUID);
    if (!user) {
      throw new Error("Session cannot be renewed");
    }

    return this.issueToken(user);
  }

  // Mismo contenido del token para el inicio de sesión y la renovación.
  private async issueToken(user: IUser): Promise<string> {
    // Cuenta a medias (sin rol): se completa para que el token no lleve roles=null.
    await this.repository.ensureMemberAccess(user.userUUID!);

    const roles = await this.repository.getUserRoles(user.userUUID!);

    const type = await this.repository.getMemberType(user.userUUID!);

    const groupID = await this.repository.getMemberGroupID(user.userUUID!);

    return this.tokenService.generate({
      user: user,
      roles: roles,
      groupID: groupID,
      typeID: type,
    });
  }

  async registerMemberInfo(email: string, info: MemberInfo): Promise<void> {
    const foundUser = await this.repository.findByEmail(email);
    if (!foundUser) {
      throw new Error("User doesn't exist");
    }

    await this.repository.registerMemberInfo(info);
    return;
  }

  async setMemberType(email: string, typeID: number): Promise<void> {
    const foundUser = await this.repository.findByEmail(email);
    if (!foundUser) {
      throw new Error("User doesn't exist");
    }

    await this.repository.setMemberTypeID(email, typeID);
    return;
  }

  async changePassword(email: string, newPw: string): Promise<void> {
    const foundUser = await this.repository.findByEmail(email);
    // console.log(foundUser);

    if (!foundUser) {
      throw new Error("User doesn't exist");
    }

    const newHashedPassword = await this.hashService.hash(newPw);

    const changedPassword = await this.repository.changePassword(
      email,
      newHashedPassword,
    );
    if (!changedPassword) {
      throw new Error("Password could not be change");
    }
  }

  async deleteAccount(email: string): Promise<void> {
    const foundUser = await this.repository.findByEmail(email);
    if (!foundUser) {
      throw new Error("Email doesn't exist");
    }

    await this.repository.deleteAccount(email);
    // if(!deletedAccount){throw new Error("Account could not be deleted")}
  }
}
