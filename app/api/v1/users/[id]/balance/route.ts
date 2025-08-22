import { query } from "@/lib/db/client";
import { NextResponse } from "next/server";
import { verifyApiToken } from "@/lib/auth";
import { manualRenewUserBalance } from "@/lib/db/users";

export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  const authError = verifyApiToken(req);
  if (authError) {
    return authError;
  }

  try {
    const body = await req.json();
    const { balance, budgetDuration, expiresAt, manualRenew } = body;
    const userId = params.id;

    let setClauses: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (manualRenew) {
      await manualRenewUserBalance(userId);
    }

    if (typeof balance === "number") {
      setClauses.push(`balance = $${idx++}`);
      values.push(balance);
    }

    if (budgetDuration !== undefined) {
      setClauses.push(`budget_duration = $${idx++}`);
      values.push(budgetDuration || null);
    }

    if (expiresAt !== undefined) {
      setClauses.push(`expires_at = $${idx++}`);
      values.push(expiresAt ? new Date(expiresAt) : null);
    }

    let result;
    if (setClauses.length > 0) {
      values.push(userId);
      result = await query(
        `UPDATE users SET ${setClauses.join(", ")} WHERE id = $${idx} RETURNING id, email, balance, budget_duration, last_renewed_at, expires_at`,
        values
      );
    } else {
      result = await query(
        `SELECT id, email, balance, budget_duration, last_renewed_at, expires_at FROM users WHERE id = $1`,
        [userId]
      );
    }

    console.log(`Update result:`, result);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "User does not exist" },
        { status: 404 }
      );
    }

    return NextResponse.json(result.rows[0]);
  } catch (error) {
    console.error("Fail to update user balance:", error);
    return NextResponse.json(
      { error: "Fail to update user balance" },
      { status: 500 }
    );
  }
}
