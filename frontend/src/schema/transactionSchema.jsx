import { z } from "zod";

const startOfToday = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
};

const isTodayOrFuture = (date) => {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value >= startOfToday();
};

export default {
  // Zod Validation Schema
  addTransactionSchema: z.object({
    date: z.string().min(1, "Date is required"),
    account: z.string().min(1, "Account is required"),
    amount: z
      .number({ invalid_type_error: "Amount must be a number" })
      .min(0.01, "Amount must be greater than 0"),
    description: z
      .string()
      .min(1, "Description is required")
      .max(255, "Description must be at most 255 characters"),
    category: z
      .string()
      .min(1, "Category is required")
      .max(255, "Category must be at most 255 characters"),
  }),
  expenseSchema: z.object({
    account: z.string().nonempty("Account is required"),
    amount: z.number().min(1, "Amount must be greater than 0"),
    category: z.string().nonempty("Category is required"),
    description: z.string().optional(),
  }),
  popupTransactionSchema: z
    .object({
      type: z.enum(["expense", "income", "transfer", "debt", "repayment"]),
      account: z.string().min(1, "Account is required"),
      date: z.date({
        required_error: "Date is required",
      }),
      amount: z.coerce
        .number({ invalid_type_error: "Amount must be a number" })
        .positive("Amount must be positive"),
      description: z.string().optional(),
      notes: z.string().optional(),
      tags: z.string().optional(),
      pendingStatus: z.number().int().min(0).max(1).optional().default(0),
      category: z.string().optional(),
      toaccount: z.string().optional(),
      debttype: z.string().optional(),
      partyId: z.string().optional(),
    })
    .superRefine((data, ctx) => {
      const description = (data.description || '').trim().toLowerCase();
      const isOpeningBalance =
        ['opening balance', 'initial balance', 'balance correction'].includes(description);

      if (
        ["expense", "income"].includes(data.type) &&
        !isOpeningBalance &&
        (!data.category || data.category === "")
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Category is required",
          path: ["category"],
        });
      }
      if (data.type === "transfer" && !data.toaccount) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Target account is required",
          path: ["toaccount"],
        });
      }
      if (data.type === "debt" && !data.partyId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Party is required",
          path: ["partyId"],
        });
      }
      if (data.type === "debt" && !data.debttype) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Please select Lent or Borrowed",
          path: ["debttype"],
        });
      }
      if (data.type === "repayment" && !data.partyId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Party is required",
          path: ["partyId"],
        });
      }
      if (data.type === "repayment" && !data.debttype) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Please select repayment direction",
          path: ["debttype"],
        });
      }
    }),
  recurringSchema: z
    .object({
      title: z.string().min(3, "Description must be at least 3 characters"),
      amount: z.coerce.number().positive("Amount must be positive"),
      type: z.enum(["INCOME", "EXPENSE", "TRANSFER"]).default("EXPENSE"),
      frequency: z
        .enum(["DAILY", "WEEKLY", "MONTHLY", "QUARTERLY", "YEARLY"])
        .default("MONTHLY"),
      startDate: z.date({
        required_error: "Start date is required",
      }),
      categoryId: z.string().min(1, "Category is required"),
      accountId: z.string().min(1, "Account is required"),
      toAccountId: z.string().optional().nullable(),
      entryType: z.enum(["auto", "manual"]).default("auto"),
      notes: z
        .string()
        .max(250, "Notes cannot exceed 250 characters")
        .optional(),
    })
    .refine(
      (data) => {
        if (data.type === "TRANSFER" && !data.toAccountId) return false;
        return true;
      },
      {
        message: "Target account is required for transfers",
        path: ["toAccountId"],
      },
    ),
};
