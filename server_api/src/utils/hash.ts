import bcrypt from "bcrypt";
async function password2Hash(password: string) {
  const saltRounds = 10;
  const salt = await bcrypt.genSalt(saltRounds, "a");
  const hash = await bcrypt.hash(password, salt);
  return hash;
}

async function comparePassword(password: string, hash: string) {
  return await bcrypt.compare(password, hash);
}

export default { password2Hash, comparePassword };
