
import type { Request, Response, NextFunction } from "express";
import { getBalancesByUserId } from "../services/wallet.service.js";
import { createDeposit } from "../../../services/deposit.service.js";

export const getBalances = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = (req as Request & { userId: string }).userId;

    const walletData = await getBalancesByUserId(userId);

    if (!walletData) {
      return res.status(404).json({
        message: "Wallet not found",
      });
    }

    return res.status(200).json(walletData);
  } catch (error) {
    next(error);
  }
};

export const deposit = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = (req as Request & { userId: string }).userId;
    const { currency, amount, idempotencyKey } = req.body;

    const result = await createDeposit({
      userId,
      currency,
      amount,
      idempotencyKey,
    });

    return res.status(result.replayed ? 200 : 201).json(result);
  } catch (error) {
    next(error);
  }
};
