export type TransactionType = "RESERVE" | "RELEASE" | "WIN" | "LOSS";

export interface TransactionInfo {
  transactionId: string;
  userId: string;
  gameId: string;
  type: TransactionType;
  amount: number;
  createdAt: Date;
}
