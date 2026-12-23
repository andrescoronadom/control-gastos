import { useLiveQuery } from 'dexie-react-hooks';
import { useDatabase } from '../../app/database-context';
import type { Expense } from '../../domain/models/expense';
import type { Order, OrderPayment } from '../../domain/models/order';
import { calculateOrderBalance } from '../../domain/services/order-balance';

function sortOrdersDesc(a: Order, b: Order): number {
  const dateA = a.deliveryOn ?? a.orderedOn;
  const dateB = b.deliveryOn ?? b.orderedOn;
  const byDate = dateB.localeCompare(dateA);
  if (byDate !== 0) return byDate;
  return b.createdAt.localeCompare(a.createdAt);
}

export function useOrders() {
  const { db } = useDatabase();

  const data = useLiveQuery(async () => {
    const [orders, payments, allocations] = await Promise.all([
      db.orders.toArray(),
      db.orderPayments.toArray(),
      db.allocations.toArray(),
    ]);

    const sortedOrders = orders.sort(sortOrdersDesc);

    const paymentsByOrder = new Map<string, OrderPayment[]>();
    for (const p of payments) {
      const list = paymentsByOrder.get(p.orderId);
      if (list) list.push(p);
      else paymentsByOrder.set(p.orderId, [p]);
    }

    const directExpensesByOrder = new Map<string, number>();
    for (const alloc of allocations) {
      if (!alloc.orderId) continue;
      directExpensesByOrder.set(
        alloc.orderId,
        (directExpensesByOrder.get(alloc.orderId) ?? 0) + alloc.amountMinor,
      );
    }

    return {
      orders: sortedOrders,
      paymentsByOrder,
      directExpensesByOrder,
    };
  }, [db]);

  return {
    isLoading: data === undefined,
    orders: data?.orders ?? [],
    paymentsByOrder: data?.paymentsByOrder ?? new Map<string, OrderPayment[]>(),
    directExpensesByOrder:
      data?.directExpensesByOrder ?? new Map<string, number>(),
  };
}

export function useOrderDetail(id: string | undefined) {
  const { db } = useDatabase();

  const detail = useLiveQuery(async () => {
    if (!id) return undefined;

    const order = await db.orders.get(id);
    if (!order) return null;

    const [payments, allocations] = await Promise.all([
      db.orderPayments.where('orderId').equals(id).toArray(),
      db.allocations.where('orderId').equals(id).toArray(),
    ]);

    const sortedPayments = payments.sort((a, b) =>
      b.paidOn.localeCompare(a.paidOn),
    );

    const expenseIds = Array.from(new Set(allocations.map((a) => a.expenseId)));
    const directExpenses: Expense[] =
      expenseIds.length > 0
        ? (await db.expenses.bulkGet(expenseIds)).filter(
            (exp): exp is Expense => exp !== undefined,
          )
        : [];

    const directExpensesMinor = allocations.reduce(
      (sum, a) => sum + a.amountMinor,
      0,
    );
    const profitability = calculateOrderBalance(
      order,
      sortedPayments,
      directExpensesMinor,
    );

    return {
      order,
      payments: sortedPayments,
      directExpenses,
      directAllocations: allocations,
      profitability,
    };
  }, [db, id]);

  return {
    isLoading: Boolean(id) && detail === undefined,
    order: detail ? detail.order : undefined,
    payments: detail?.payments ?? [],
    directExpenses: detail?.directExpenses ?? [],
    directAllocations: detail?.directAllocations ?? [],
    profitability: detail?.profitability,
  };
}
