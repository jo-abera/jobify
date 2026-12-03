/**
 * Authentication controller.
 *
 * Email/password register & login, password reset, update password, and
 * Google OAuth callback (Passport). All handlers use plain try/catch.
 * Token responses use signAndSend for a consistent { status, token, data } shape.
 */

const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const prisma = require("../config/db");
const Email = require("../utils/email");
const cloudinary = require("../utils/cloudinary");
const { sanitizeUserForClient } = require("../utils/sanitizeUser");
const {
  LIMITS,
  sanitizePlainText,
  sanitizeOptionalText,
  sanitizeSkillList,
} = require("../utils/sanitizeText");
const { PublicUserSelect } = require("../utils/publicUser");
const { normalizeProfileUrl } = require("../utils/profileUrls");
const resumeStorage = require("../utils/resumeStorage");
const { validatePassword } = require("../utils/passwordValidation");

//const { OAuth2Client } = require("google-auth-library");
// const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const {
  GOOGLE_PLACEHOLDER_PASSWORD,
  TELEGRAM_PLACEHOLDER_PASSWORD,
  isOAuthOnlyPassword,
} = require("../constants/oauthPasswords");
const { verifyTelegramLogin } = require("../utils/telegramLoginVerify");
const {
  getTelegramBotUsername,
  isTelegramBotConfigured,
} = require("../config/telegram");
const JOB_TYPES = ["Full-time", "Part-time", "Internship", "Contract"];
const WORK_MODES = ["Remote", "On-site", "Hybrid"];

/**
 * Signs JWT and responds with token + public user profile.
 * Mutates user object to strip sensitive fields before serialization.
 */

// It is used to generate a token and send response after login/register.
//

const signAndSend = (user, statusCode, res) => {
  const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar,
    location: user.location,
    phone: user.phone,
    bio: user.bio,
    githubUrl: user.githubUrl,
    linkedinUrl: user.linkedinUrl,
    portfolioUrl: user.portfolioUrl,
    skills: user.skills,
    preferredJobTypes: user.preferredJobTypes,
    preferredWorkModes: user.preferredWorkModes,
    salaryExpectationMin: user.salaryExpectationMin,
    salaryExpectationMax: user.salaryExpectationMax,
    isVerified: user.isVerified,
    createdAt: user.createdAt,
    resumeUrl: user.resumeUrl,
    resumeFileName: user.resumeFileName,
    resumeMimeType: user.resumeMimeType,
    resumeUploadedAt: user.resumeUploadedAt,
  };

  res.status(statusCode).json({
    status: "success",
    token,
    data: { user: sanitizeUserForClient(safeUser) },
  });
};

exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body || {};

    // Basic validation inputs are required
    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Please provide name, email and password to register.",
      });
    }
    // Enforce shared password policy (min length only; spaces allowed).
    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({ message: passwordCheck.message });
    }

    //  Check if the email is already in use. If it is, return an error
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res
        .status(400)
        .json({ message: "Email already in use. Please login instead." });
    }

    // Hash the password using Bcrypt before storing it in the database
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create a new user in the database
    const newUser = await prisma.user.create({
      data: {
        name: sanitizePlainText(name, LIMITS.name),
        email,
        password: hashedPassword,
        isVerified: true,
        // skills: [],
        // preferredJobTypes: [],
        // preferredWorkModes: [],
      },
    });

    // Send a welcome email to the user. If the email is not configured, Log a message to the console and continue without failing the registration process
    if (Email.isConfigured()) {
      try {
        const url = `${process.env.FRONTEND_URL || "http://localhost:5174"}/jobs`;
        await new Email(newUser, url).sendWelcome();
      } catch (emailErr) {
        console.log("Welcome email failed:", emailErr.message);
      }
    }

    signAndSend(newUser, 201, res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Registration failed. Please try again." });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    // 1. Check if email and password are provided
    if (!email || !password) {
      return res.status(400).json({
        message: " Please provide email and password to login",
      });
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || !user.password) {
      return res.status(401).json({ message: "Incorrect email or password" });
    }

    if (isOAuthOnlyPassword(user.password)) {
      const msg =
        user.password === TELEGRAM_PLACEHOLDER_PASSWORD
          ? "This account uses Telegram login. Sign in with Telegram."
          : "This account uses Google login. Please sign in with Google or reset your password to set a new one.";
      return res.status(401).json({ message: msg });
    }

    if (!(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Incorrect email or password" });
    }

    if (user.isBanned) {
      return res.status(403).json({
        message: "Your account has been banned",
      });
    }

    signAndSend(user, 200, res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Login failed. Please try again." });
  }
};

/**
 * Passport success handler — issues JWT and redirects to frontend /auth/callback.
 * req.user is set by passport.authenticate in auth.routes.
 */
/** Telegram Login Widget — POST body is the widget user object + hash */
exports.telegramLogin = async (req, res) => {
  try {
    const verified = verifyTelegramLogin(req.body || {});
    if (!verified.ok) {
      return res.status(401).json({ message: verified.reason });
    }

    let user = await prisma.user.findUnique({
      where: { telegramId: verified.telegramId },
    });

    if (user) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          telegramUsername: verified.telegramUsername,
          name: sanitizePlainText(verified.name, LIMITS.name),
          ...(verified.avatar && !user.avatar ? { avatar: verified.avatar } : {}),
        },
      });
    } else {
      const email = `telegram_${verified.telegramId}@telegram.jobify`;
      const existingEmail = await prisma.user.findUnique({ where: { email } });
      if (existingEmail) {
        return res.status(409).json({
          message:
            "Could not create Telegram account. Contact support or use email login.",
        });
      }

      user = await prisma.user.create({
        data: {
          name: sanitizePlainText(verified.name, LIMITS.name),
          email,
          password: TELEGRAM_PLACEHOLDER_PASSWORD,
          telegramId: verified.telegramId,
          telegramUsername: verified.telegramUsername,
          avatar: verified.avatar || null,
          isVerified: true,
        },
      });
    }

    if (user.isBanned) {
      return res.status(403).json({ message: "Your account has been banned" });
    }

    signAndSend(user, 200, res);
  } catch (err) {
    console.error("[auth] telegram login failed:", err.message || err);
    res.status(500).json({ message: "Telegram sign-in failed" });
  }
};

exports.getTelegramWidgetConfig = (req, res) => {
  const botUsername = getTelegramBotUsername();
  res.json({
    enabled: Boolean(botUsername && isTelegramBotConfigured()),
    botUsername: botUsername || null,
  });
};

exports.googleCallback = (req, res) => {
  try {
    const frontend = process.env.FRONTEND_URL || "http://localhost:5174";

    if (req.user?.isBanned) {
      return res.redirect(`${frontend}/login?error=banned`);
    }

    const token = jwt.sign({ userId: req.user.id }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    });
    res.redirect(`${frontend}/auth/callback?token=${token}`);
  } catch (err) {
    const frontend = process.env.FRONTEND_URL || "http://localhost:5174";
    res.redirect(`${frontend}/login?error=google_failed`);
  }
};

/** Client clears localStorage token; included for API symmetry. */
exports.logout = async (req, res) => {
  res
    .status(200)
    .json({ status: "success", message: "Logged out successfully" });
};

// Get the current logged in user's profile. Protected route, requires auth middleware.
exports.getMe = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: PublicUserSelect,
    });
    res.status(200).json({
      status: "success",
      data: { user: sanitizeUserForClient(user) },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Could not get user profile." });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res
        .status(400)
        .json({ message: "Please provide your email address." });
    }
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return res
        .status(404)
        .json({ message: "There is no user with that email address." });
    }

    if (isOAuthOnlyPassword(user.password)) {
      const msg =
        user.password === TELEGRAM_PLACEHOLDER_PASSWORD
          ? "This account uses Telegram login. Sign in with Telegram instead."
          : "This account uses Google login. Sign in with Google instead.";
      return res.status(400).json({ message: msg });
    }

    // It is used to generate a reset token and hash it.
    // Generates a 32-byte random token and converts it to a hex string — this becomes the reset link token
    // This is the token you send to the user via email. So the user can click the link to reset their password.
    const resetToken = crypto.randomBytes(32).toString("hex");

    // Hashes the token with SHA-256 before storing it in the database. So even if the DB is leaked, attackers can't use the raw token to reset passwords.
    // This ensures the token is secure and can't be tampered with.
    const hashedToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    // It is used to update the user's password reset token and expiration.
    // Stores the hashed token and sets an expiration time (10 minutes from now).
    // This ensures the token is only valid for a short period of time.
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetToken: hashedToken,
        passwordResetExpires: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes from now
      },
    });

    // It is used to generate a reset URL.
    // Combines the frontend URL with the reset token to create a valid reset link.
    const resetURL = `${process.env.FRONTEND_URL || "http://localhost:5174"}/reset-password/${resetToken}`;

    if (!Email.isConfigured()) {
      console.log("[dev] Password reset URL (email not configured):", resetURL);
      return res.status(200).json({
        status: "success",
        message: "Reset logged to server console (email not configured)",
      });
    }

    try {
      await new Email(user, resetURL).sendPasswordReset();
      return res.status(200).json({
        status: "success",
        message: "Password reset link sent to your email",
      });
    } catch (emailErr) {
      console.error("Email send error:", emailErr);
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordResetToken: null, passwordResetExpires: null },
      });
      return res.status(500).json({
        message:
          "There was an error sending the email. Please try again later.",
      });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "something went wrong" });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { password } = req.body;
    if (!password) {
      return res.status(400).json({ message: "Please provide a new password" });
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({ message: passwordCheck.message });
    }

    // Takes the token from the URL (req.params.token), hashes it, then looks up the matching hash in the DB
    // This is the token you get from the user's email. So you can verify it's valid and not expired.
    const hashedToken = crypto
      .createHash("sha256")
      .update(req.params.token)
      .digest("hex");

    const user = await prisma.user.findFirst({
      where: {
        // Looks for the hashed token in the DB.
        passwordResetToken: hashedToken,
        // greater than refers to the hashed token expiration time is in the future.
        passwordResetExpires: { gt: new Date() },
      },
    });
    if (!user) {
      return res
        .status(400)
        .json({ message: "Token is invalid or has expired" });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        passwordResetToken: null,
        passwordResetExpires: null,
        passwordChangedAt: new Date(),
      },
    });

    signAndSend(updated, 200, res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Password reset failed" });
  }
};

exports.updatePassword = async (req, res) => {
  try {
    const { passwordCurrent, password } = req.body;

    if (!passwordCurrent || !password) {
      return res
        .status(400)
        .json({ message: "Please provide current and new password" });
    }
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (isOAuthOnlyPassword(user.password)) {
      return res.status(400).json({
        message: "OAuth accounts cannot change password here. Use the same sign-in method.",
      });
    }
    // Before changing password, verifies the current password is correct — prevents someone who grabbed an unlocked screen from changing the password
    // Compares the submitted current password (passwordCurrent) against the stored user password (user.password)
    if (!(await bcrypt.compare(passwordCurrent, user.password))) {
      return res
        .status(401)
        .json({ message: "Your current password is wrong" });
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({ message: passwordCheck.message });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        passwordChangedAt: new Date(),
      },
    });

    signAndSend(updated, 200, res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Password update failed." });
  }
};

/**
 * Carrer profile update endpoint.
 *
 * Handles tab 1 fields: avatar, name, contact info, bio and skill tags.
 * Keeps shape strict so frontend state stays pridctable.
 *
 */

exports.updateProfile = async (req, res) => {
  try {
    const {
      avatar,
      name,
      location,
      phone,
      bio,
      skills,
      githubUrl,
      linkedinUrl,
      portfolioUrl,
    } = req.body;

    let normalizedSkills = undefined;

    if (skills !== undefined) {
      // Validation: Ensure "skills" is an array of strings.
      // Rejects invalid input such as non-array values.
      if (!Array.isArray(skills)) {
        return res
          .status(400)
          .json({ message: "Skills must be an array of strings." });
      }
      normalizedSkills = sanitizeSkillList(skills);
    }

    /**!== undefined :- means Did the user send this field?
     *
     *  USING Tertary Operator
     *
     * If "avatar" is provided, convert it to a string, trim whitespace, and set it to null if it becomes empty.
     * If "avatar" is not provided (undefined), keep it as undefined so it can be ignored in the update logic.
     *
     * Checks whether "avatar" is provided (not undefined) before processing it.
     * This ensures we only handle avatar updates when the user actually sends a file/value.
     */
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        avatar:
          avatar !== undefined ? String(avatar).trim() || null : undefined,
        name:
          name !== undefined
            ? sanitizePlainText(name, LIMITS.name) || undefined
            : undefined,
        location:
          location !== undefined
            ? sanitizeOptionalText(location, LIMITS.location)
            : undefined,
        phone:
          phone !== undefined
            ? sanitizeOptionalText(phone, LIMITS.name)
            : undefined,
        bio:
          bio !== undefined ? sanitizeOptionalText(bio, LIMITS.bio) : undefined,
        githubUrl:
          githubUrl !== undefined ? normalizeProfileUrl(githubUrl) : undefined,
        linkedinUrl:
          linkedinUrl !== undefined ? normalizeProfileUrl(linkedinUrl) : undefined,
        portfolioUrl:
          portfolioUrl !== undefined
            ? normalizeProfileUrl(portfolioUrl)
            : undefined,
        skills: normalizedSkills !== undefined ? normalizedSkills : undefined,
      },

      select: PublicUserSelect,
    });
    res.status(200).json({
      status: "success",
      data: { user: sanitizeUserForClient(updated) },
    });
  } catch (err) {
    console.error("updateProfile:", err);
    if (err.code === "P2022") {
      return res.status(503).json({
        message:
          "Profile link fields are not in the database yet. Run `npx prisma db push`, then `npx prisma generate` and restart the server.",
      });
    }
    res.status(500).json({
      message: err.message || "Failed to update profile",
    });
  }
};

/**
 * Job preference update endpoint.
 *
 * Handles tab 2 fields: job types, work modes, and salary expectation range.
 */

exports.updatePreferences = async (req, res) => {
  try {
    const {
      preferredJobTypes,
      preferredWorkModes,
      salaryExpectationMin,
      salaryExpectationMax,
    } = req.body;

    if (
      !Array.isArray(preferredJobTypes) ||
      !Array.isArray(preferredWorkModes)
    ) {
      return res
        .status(400)
        .json({ message: "Job types and work modes must be arrays." });
    }

    const invalidJobType = preferredJobTypes.find(
      (item) => !JOB_TYPES.includes(item),
    );

    if (invalidJobType) {
      return res
        .status(400)
        .json({ message: `Unsupported job type: ${invalidJobType}` });
    }
    const invalidWorkMode = preferredWorkModes.find(
      (item) => !WORK_MODES.includes(item),
    );

    if (invalidWorkMode) {
      return res
        .status(400)
        .json({ message: `Unsupported work mode: ${invalidWorkMode}` });
    }

    const min =
      salaryExpectationMin === null || salaryExpectationMin === undefined
        ? null
        : Number(salaryExpectationMin);

    const max =
      salaryExpectationMax === null || salaryExpectationMax === undefined
        ? null
        : Number(salaryExpectationMax);

    if (
      (min !== null && Number.isNaN(min)) ||
      (max !== null && Number.isNaN(max))
    ) {
      return res
        .status(400)
        .json({ message: "Salary expectations must be numeric." });
    }

    if (min !== null && max !== null && min > max) {
      return res
        .status(400)
        .json({ message: "Minimum salary cannot exceed maximum salary" });
    }

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        preferredJobTypes,
        preferredWorkModes,
        salaryExpectationMin: min === null ? null : Math.floor(min),
        salaryExpectationMax: max === null ? null : Math.floor(max),
      },
      select: PublicUserSelect,
    });

    res.status(200).json({
      status: "success",
      data: { user: sanitizeUserForClient(updated) },
    });
  } catch (err) {
    console.error(err);
    console.error(err);
    res.status(500).json({ message: "Failed to update preference" });
  }
};

/**
 * Avatar upload endpoint.
 *
 * Converts a small image file to a data URL and stores it on User.avatar.
 * The UI can render this value directly in <img src="...">, including in the navbar.
 * *****************************************************************************
 * Prefers Cloudinary (short CDN URL in User.avatar). Falls back to a data URL
 * when CLOUDINARY_* env vars are unset — local demo only, not for production.
 */

exports.uploadAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Avatar file is required" });
    }

    /**Used for converting images to base 64 which not recommended for database due to its large string */

    // const mime = req.file.mimetype || "image/png";
    // const base64 = req.file.buffer.toString("base64");
    // const dataURL = `data:${mime};base64,${base64}`;

    let avatarUrl;

    if (cloudinary.isConfigured()) {
      avatarUrl = await cloudinary.uploadAvatar(req.file.buffer, req.user.id);
    } else {
      console.warn(
        "[avatar] Cloudinary not configured — storing data URL (demo only)",
      );
      const mime = req.file.mimetype || "image/png";
      const base64 = req.file.buffer.toString("base64");
      avatarUrl = `data:${mime};base64,${base64}`;
    }

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      //data: { avatar: dataURL },
      data: { avatar: avatarUrl },
      select: PublicUserSelect,
    });

    res
      .status(200)
      .json({ status: "success", data: { user: sanitizeUserForClient(updated) } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to upload avatar" });

    // console.error("[avatar upload]", err);
    // const detail =
    //   process.env.NODE_ENV === "development" ? err.message : undefined;
    // res.status(500).json({
    //   message: "Failed to upload avatar.",
    //   ...(detail && { detail }),
    // });
  }
};

/**
 * Stream the logged-in user's avatar (optimized). Falls back when the browser
 * cannot load res.cloudinary.com directly (connection reset, etc.).
 */
exports.serveAvatarPreview = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { avatar: true },
    });
    const stored = user?.avatar;
    if (!stored) {
      return res.status(404).json({ message: "No avatar" });
    }

    if (stored.startsWith("data:")) {
      const match = stored.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        return res.status(400).json({ message: "Invalid avatar data" });
      }
      res.set("Content-Type", match[1]);
      res.set("Cache-Control", "private, max-age=300");
      return res.send(Buffer.from(match[2], "base64"));
    }

    const delivery = cloudinary.buildAvatarDeliveryUrl(stored, {
      width: 256,
      height: 256,
    });
    const upstream = await fetch(delivery);
    if (!upstream.ok) {
      return res.status(502).json({ message: "Could not load avatar from storage" });
    }
    const body = Buffer.from(await upstream.arrayBuffer());
    const type = upstream.headers.get("content-type") || "image/jpeg";
    res.set("Content-Type", type);
    res.set("Cache-Control", "private, max-age=300");
    res.send(body);
  } catch (err) {
    console.error("[avatar preview]", err);
    res.status(500).json({ message: "Failed to load avatar" });
  }
};

/**
 * Account deletion endpoint.
 *
 * Removes user-owned tracker entries first, then deletes the user account.
 */

exports.deleteAccount = async (req, res) => {
  try {
    const versions = await prisma.resumeVersion.findMany({
      where: { userId: req.user.id },
      select: { id: true, resumeUrl: true },
    });
    for (const version of versions) {
      await resumeStorage.removeResumeFileByKey(version.id, version.resumeUrl);
    }
    await prisma.resumeVersion.deleteMany({ where: { userId: req.user.id } });
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { resumeUrl: true },
    });
    if (user?.resumeUrl && versions.length === 0) {
      await resumeStorage.removeResumeFile(req.user.id, user.resumeUrl);
    }
    await prisma.savedJob.deleteMany({ where: { userId: req.user.id } });
    await prisma.user.delete({ where: { id: req.user.id } });
    res
      .status(200)
      .json({ status: "success", message: "Account deleted successfuly" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to delete account" });
  }
};
