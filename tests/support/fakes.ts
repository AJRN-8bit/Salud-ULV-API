// Identificador de miembro usado en las pruebas de sesión.
export const MEMBER_UUID = "b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

// UC-003: el rol Admin se confirma en la base en cada petición. En estas pruebas
// quien trae el rol en el token lo sigue teniendo.
export const stillAdmins = {
  isAdmin: async () => true,
  changeRole: async () => "changed" as const,
};
