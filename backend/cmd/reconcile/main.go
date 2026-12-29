// Command reconcile reports discrepancies without changing player history.
package main

import (
	"context"
	"database/sql"
	"fmt"
	"log"
	"os"
	"pending/internal/server"
	"time"
)

func main() {
	pool, err := server.Connect(os.Getenv("DATABASE_URL")).DB()
	if err != nil {
		log.Fatal("database unavailable")
	}
	defer pool.Close()
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	tx, err := pool.BeginTx(ctx, &sql.TxOptions{ReadOnly: true, Isolation: sql.LevelRepeatableRead})
	if err != nil {
		log.Fatal(err)
	}
	defer tx.Rollback()
	var saves, mismatches int
	err = tx.QueryRowContext(ctx, `with totals as (
 select game_save_id,sum(amount) filter(where transaction_type='Committed') committed,
 sum(amount) filter(where transaction_type='Paid') paid from budget_transactions group by game_save_id
 ), wallets as (select game_save_id,sum(amount) delta from personal_transactions group by game_save_id),
 bad as (select o.game_save_id from purchase_orders o
 left join invoice_checks i on i.purchase_order_id=o.id
 left join budget_transactions t on t.purchase_order_id=o.id
 left join goods_receipts r on r.purchase_order_id=o.id
 group by o.id,i.amount,i.verified
 having count(t.id)<>1 or i.amount is distinct from o.total_amount or min(t.amount) is distinct from o.total_amount
 or i.verified is distinct from (o.status='Completed') or (count(r.id)=1)<>(o.status='Completed')
 or min(t.transaction_type) is distinct from case when o.status='Completed' then 'Paid' else 'Committed' end)
 select count(*),count(*) filter(where b.game_save_id is null or c.game_save_id is null
 or b.committed_amount<>coalesce(t.committed,0) or b.spent_amount<>coalesce(t.paid,0)
 or c.wallet<>1000000+coalesce(w.delta,0) or g.id in (select game_save_id from bad))
 from game_saves g left join budgets b on b.game_save_id=g.id left join careers c on c.game_save_id=g.id
 left join totals t on t.game_save_id=g.id left join wallets w on w.game_save_id=g.id`).Scan(&saves, &mismatches)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Printf("saves=%d inconsistent=%d\n", saves, mismatches)
	if mismatches > 0 {
		os.Exit(1)
	}
}
