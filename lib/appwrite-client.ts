import { Account, Client, Databases, OAuthProvider } from "appwrite"

export const client = new Client()
  .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT ?? "https://cloud.appwrite.io/v1")
  .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID ?? "")

export const appwriteAccount = new Account(client)
export const appwriteDatabases = new Databases(client)

export { OAuthProvider }
