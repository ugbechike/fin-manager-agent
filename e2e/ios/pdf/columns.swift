import AppKit
import PDFKit

// Synthetic TD-style pages, drawn column first so PDFKit must reconstruct each row.
class Probe:NSView {
 var rows=[[String]]()
 override func draw(_ rect:NSRect){
  for col in 0..<7{
   for (index,row) in rows.enumerated() where col<row.count && !row[col].isEmpty {
    (row[col] as NSString).draw(at:NSPoint(x:[20,210,320,440,530,620,830][col],y:760-22*index),withAttributes:[.font:NSFont.systemFont(ofSize:10)])
   }
  }
 }
}
let sample=Probe(frame:NSRect(x:0,y:0,width:940,height:800))
let fixtures=[
 [["Statement of Account","Branch No.","Account No."],
  ["","00000","000000000"],
  ["Account type","Statement From","To"],
  ["TD Chequing","AUG 31/26","SEP 29/26"],
  ["Description","Withdrawals","Deposits","Date","Balance"],
  ["BALANCE FORWARD","","","AUG31","500.00"],
  ["Netflix 10.00_V","10.00","","SEP 1",""],
  ["Pay","","20.00","SEP28","510.00"],
  ["Closing Balance","","","SEP29","510.00"]],
 [["Statement Date: December 29, 2026"],
  ["Previous Statement: November 27, 2026"],
  ["Statement period: November 28, 2026 - December 29, 2026"],
  ["","","","","","Rewards Summary"],
  ["","","","","","Previous Balance","$3.99"],
  ["Transactio","Posting","","","","Payment Information"],
  ["n Date","Date","Activity Description","","Amount($)","Minimum Payment","$5.00"],
  ["","","PREVIOUS STATEMENT BALANCE","","$100.00","Credit Limit","$520"],
  ["NOV 30","DEC 1","Spotify","","$10.00","CALCULATING YOUR BALANCE"],
  ["","","FOREIGN CURRENCY 7.00 USD","","","Previous Balance","$100.00"],
  ["","","@ EXCHANGE RATE 1.4321","","","Interest","$0.00"],
  ["","","","","Continued","NEW BALANCE","$110.00"],
  ["New Balance","Minimum Payment","Due Date"],
  ["$109.00","$5.00","Jan 12"]]
]
for f in fixtures{
 sample.rows=f
 let document=PDFDocument(data:sample.dataWithPDF(inside:sample.bounds))!
 let page=document.page(at:0)!
 print(StatementLayout.extract(page,page.string!)!)
 print("===END===")
}
