// Owner-only read model; active new-system ledger, not guesses from legacy rows.
// One SQLite/D1 snapshot so COD and stock summary cannot mix revisions.
const query=`WITH
 active_orders AS (
 SELECT s.status,o.body,json_extract(o.body,'$.payment') payment,
 json_extract(o.body,'$.paymentState') paymentState,
 CAST(json_extract(o.body,'$.total') AS INTEGER) total,
 coalesce(CAST(json_extract(o.body,'$.codCollected') AS INTEGER),0) collected,
 coalesce(json_extract(o.body,'$.returnFinancialReview'),0) review,
 coalesce(CAST(json_extract(o.body,'$.returnDamaged') AS INTEGER),0) damaged
 FROM bo_orders o JOIN bo_order_state s ON s.id=o.id WHERE o.historical=0
 ),
 order_totals AS (
 SELECT coalesce(sum(CASE WHEN payment='COD' AND paymentState='collect_on_delivery' AND review=0 AND status IN('pending','packed') THEN total ELSE 0 END),0) codNotDispatched,
 coalesce(sum(CASE WHEN payment='COD' AND paymentState='collect_on_delivery' AND review=0 AND status IN('dispatched','delivered') THEN total ELSE 0 END),0) codAwaitingCarrier,
 coalesce(sum(CASE WHEN payment='COD' THEN collected ELSE 0 END),0) codCollected,
 coalesce(sum(CASE WHEN payment='COD' AND status='cancelled' AND collected=0 THEN total ELSE 0 END),0) codCancelled,
 coalesce(sum(CASE WHEN payment='COD' AND review=1 THEN total ELSE 0 END),0) codReview,
 coalesce(sum(damaged),0) returnsDamaged FROM active_orders
 ),
 stock_totals AS (
 SELECT coalesce(sum(total),0) stockLeft,coalesce(sum(CASE WHEN total<=5 THEN 1 ELSE 0 END),0) stockLow
 FROM (SELECT s.product_id,sum(s.qty) total FROM bo_stock s JOIN bo_documents d ON d.kind='product' AND d.key=s.product_id WHERE coalesce(json_extract(d.body,'$.stockArchived'),0)=0 GROUP BY s.product_id)
 ),
 movements AS (
 SELECT coalesce(sum(CASE WHEN reason LIKE 'in: %' AND after_qty>before_qty THEN after_qty-before_qty ELSE 0 END),0) stockIn,
 coalesce(sum(CASE WHEN reason LIKE 'damage: %' AND after_qty<before_qty THEN before_qty-after_qty ELSE 0 END),0) damagedOnHand,
 coalesce(sum(CASE WHEN reason='order_edit_net_reservation' AND after_qty<before_qty THEN before_qty-after_qty ELSE 0 END),0) editsIssued,
 coalesce(sum(CASE WHEN reason='inspected_sellable_return' AND after_qty>before_qty THEN after_qty-before_qty ELSE 0 END),0) inspectedReturns,
 coalesce(sum(CASE WHEN reason='release_reserved_stock' THEN after_qty-before_qty ELSE 0 END),0) cancelledReservations
 FROM bo_admin_movements
 ),
 reserved AS (SELECT coalesce(sum(before_qty-after_qty),0) checkoutIssued FROM bo_movements)
 SELECT *, (SELECT count(*) FROM bo_orders WHERE historical=1) historicalCount FROM order_totals,stock_totals,movements,reserved`;
export async function dashboardSummary(db){
 const row=await db.prepare(query).first();if(!row||Object.values(row).some(x=>!Number.isSafeInteger(x)||x<0))throw Error('dashboard_summary_unconfirmed');
 return {...row,codPending:row.codNotDispatched+row.codAwaitingCarrier,stockIssued:row.checkoutIssued+row.editsIssued,stockDamaged:row.damagedOnHand+row.returnsDamaged,scope:'new_system_only'};
}
