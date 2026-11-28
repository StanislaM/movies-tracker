"use server";

import { z } from "zod";
import * as argon2 from "argon2";
import { StatusCodes } from "http-status-codes";
import {
  FeatureResponse,
  LoginData,
  LoginResponseData,
  RegisterData,
  RegisterResponseData,
} from "@/src/types";
import { db } from "@/src/prisma/db";
import { isSqlQueryError } from "@/src/lib/utils";
import { cookies } from "next/headers";
import { clearExpiredSessions, createSession, getSession } from "./session";

//#region Register
export async function register(
  data: RegisterData,
): Promise<FeatureResponse<RegisterResponseData>> {
  // Schema validation
  const registerFormSchema = z.object({
    name: z
      .string()
      .min(2, "Name must be at least 2 characters")
      .max(32, "Name must be at most 32 characters"),
    email: z.email("Enter a valid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 symbols")
      .max(255, "Password must be at most 255 symbols")
      .regex(/[A-Z]/, "Need uppercase")
      .regex(/[0-9]/, "Need number")
      .regex(/[^A-Za-z0-9]/, "Need special char"),
  });

  // Validating
  const validationResult = registerFormSchema.safeParse(data);

  // If fields failed vaidation
  if (!validationResult.success) {
    return {
      isOk: false,
      status: StatusCodes.BAD_REQUEST,
      errorMessage: "Validation error",
      data: null,
    };
  }

  // User creating
  // Password hashing
  const hashedPassword = await argon2.hash(data.password, {
    type: argon2.argon2id,
    salt: Buffer.from(process.env.ARGON_SALT!, "hex"),
  });

  try {
    // Add user to DB
    const user = await db.orm.public.User.select("id", "email", "name").create({
      email: data.email,
      name: data.name,
      passwordHash: hashedPassword,
    });

    // Session creating
    const isSessionCreated = await createSession(user.id);

    if (!isSessionCreated) {
      return {
        isOk: false,
        status: StatusCodes.INTERNAL_SERVER_ERROR,
        errorMessage: "Something went wrong",
        data: null,
      };
    }

    // User successfully created
    return {
      data: { ...user, imgUrl: null },
      isOk: true,
      status: StatusCodes.CREATED,
    };
  } catch (err: unknown) {
    if (isSqlQueryError(err)) {
      switch (err.sqlState) {
        case "23505":
          // User already exists
          return {
            isOk: false,
            status: StatusCodes.CONFLICT,
            errorMessage: "An account with this email already exists",
            data: null,
          };
      }
    }

    console.error(err);
    // Server error
    return {
      isOk: false,
      status: StatusCodes.INTERNAL_SERVER_ERROR,
      errorMessage: "Something went wrong",
      data: null,
    };
  }
}
// #endregion
//#region Login
export async function login(
  data: LoginData,
): Promise<FeatureResponse<LoginResponseData>> {
  //User searching
  try {
    const user = await db.orm.public.User.where({ email: data.email }).first();

    if (!user) {
      // Cant find user
      return {
        isOk: false,
        status: StatusCodes.UNAUTHORIZED,
        errorMessage: "Wrong email or password",
        data: null,
      };
    }

    const isPasswordCorrect = await argon2.verify(
      user.passwordHash,
      data.password,
    );

    if (!isPasswordCorrect) {
      // Wrong password
      return {
        isOk: false,
        status: StatusCodes.UNAUTHORIZED,
        errorMessage: "Wrong email or password",
        data: null,
      };
    }

    // Session creating
    const isSessionCreated = await createSession(user.id);

    if (!isSessionCreated) {
      return {
        isOk: false,
        status: StatusCodes.INTERNAL_SERVER_ERROR,
        errorMessage: "Something went wrong",
        data: null,
      };
    }

    // Cleaning expired sessions
    await clearExpiredSessions(user.id);

    // Successfully logged in
    return {
      isOk: true,
      status: StatusCodes.OK,
      data: { email: user.email, name: user.name, imgUrl: user.imgUrl },
    };
  } catch (err) {
    console.error(err);
    // Server or db error
    return {
      isOk: false,
      status: StatusCodes.INTERNAL_SERVER_ERROR,
      errorMessage: "Something went wrong",
      data: null,
    };
  }
}
// #endregion
//#region Logout
export async function logout(): Promise<FeatureResponse<null>> {
  // Session validation
  const session = await getSession();
  if (!session) {
    return {
      isOk: false,
      data: null,
      status: StatusCodes.UNAUTHORIZED,
      errorMessage: "Unauthorized",
    };
  }

  // Get session token
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("session")?.value;

  if (!sessionToken) {
    // Token missing
    return {
      isOk: false,
      status: StatusCodes.UNAUTHORIZED,
      errorMessage: "Unauthorized",
      data: null,
    };
  }

  // Remove session from db
  try {
    await db.orm.public.Session.where({
      userId: session.userId,
      tokenHash: sessionToken,
    }).delete();

    cookieStore.delete("session");

    return {
      isOk: true,
      status: StatusCodes.OK,
      data: null,
    };
  } catch (err) {
    console.error(err);
    return {
      // Deletion error
      isOk: false,
      status: StatusCodes.INTERNAL_SERVER_ERROR,
      errorMessage: "Something went wrong",
      data: null,
    };
  }
}
// #endregion
