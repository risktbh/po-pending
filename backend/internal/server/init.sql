insert into budgets(game_save_id) values (@sid);
insert into desktop_layouts(game_save_id) values (@sid);
insert into employee_states(game_save_id,employee_id,availability) select @sid,id,online from employees;
insert into supplier_states(game_save_id,supplier_id,relationship_score) select @sid,id,least(100,60+supplier_code*3) from suppliers;
insert into purchase_requests(game_save_id,code,pr_number,requester_id,department_id,title,description,priority,estimated_budget,request_day,deadline_day,status,history)
 select @sid,t.code,'PR-'||(1001+t.code),e.id,e.department_id,p.name,t.body,t.priority,t.budget,1,t.deadline,t.status,array['2026-01-05 · '||t.status]
 from request_templates t join employees e on e.id=t.requester_id join products p on p.id=t.product_id;
insert into purchase_request_items(game_save_id,purchase_request_id,product_id,quantity,estimated_unit_price)
 select @sid,r.id,t.product_id,t.qty,t.budget/t.qty from purchase_requests r join request_templates t using(code) where r.game_save_id=@sid;
insert into request_for_quotations(game_save_id,purchase_request_id,rfq_number,status,issued_day,deadline_day)
 select @sid,id,'RFQ-'||(1001+code),'Demo',1,deadline_day from purchase_requests where game_save_id=@sid;
insert into quotations(game_save_id,rfq_id,supplier_id,quotation_number,subtotal,total_amount,lead_time_days,validity_day,status)
 select @sid,f.id,s.id,'Q-'||r.code||'-'||s.supplier_code,sp.unit_price*t.qty,sp.unit_price*t.qty,sp.lead_time_days,r.deadline_day,'Demo'
 from request_for_quotations f join purchase_requests r on r.id=f.purchase_request_id join request_templates t using(code)
 join supplier_products sp on sp.product_id=t.product_id join suppliers s on s.id=sp.supplier_id
 where f.game_save_id=@sid and s.supplier_code in (t.vendor,(t.vendor+1)%15,(t.vendor+2)%15);
update quotations set subtotal=118000000,total_amount=118150000,shipping_cost=150000 where game_save_id=@sid and quotation_number='Q-0-1';
insert into quotation_items(game_save_id,quotation_id,product_id,quantity,unit_price)
 select @sid,q.id,i.product_id,i.quantity,q.subtotal/i.quantity from quotations q join request_for_quotations f on q.rfq_id=f.id join purchase_request_items i on i.purchase_request_id=f.purchase_request_id where q.game_save_id=@sid;
insert into approvals(game_save_id,purchase_request_id,approver_id,status,submitted_day)
 select @sid,r.id,e.id,'Pending Approval',1 from purchase_requests r cross join employees e where e.employee_code=0 and r.game_save_id=@sid and r.status='Pending Approval';
insert into emails(game_save_id,code,sender,recipient,subject,body,folder,purchase_request_id,day,minute)
 select @sid,r.code,e.name,p.name,t.subject,t.body,'Inbox',r.id,1,480 from purchase_requests r join request_templates t using(code) join employees e on e.id=r.requester_id join players p on p.game_save_id=r.game_save_id where r.game_save_id=@sid and r.code<15;
insert into email_recipients(game_save_id,email_id,address) select @sid,id,recipient from emails where game_save_id=@sid;
insert into email_attachments(game_save_id,email_id,name) select @sid,m.id,r.pr_number||'.pdf' from emails m join purchase_requests r on r.id=m.purchase_request_id where m.game_save_id=@sid;
insert into chat_conversations(game_save_id,code,name,is_group,reply)
 select @sid,employee_code,name,employee_code in (7,8),communication_style from employees where employee_code<9;
insert into chat_conversations(game_save_id,code,name,reply) select @sid,9+supplier_code,contact_person,reply from suppliers;
insert into chat_participants(game_save_id,conversation_id,employee_id)
 select @sid,c.id,e.id from chat_conversations c join employees e on c.code=e.employee_code or (c.code=7 and e.employee_code in (0,5)) or (c.code=8 and e.employee_code in (4,6)) where c.game_save_id=@sid and c.code<9;
insert into chat_participants(game_save_id,conversation_id,supplier_id)
 select @sid,c.id,s.id from chat_conversations c join suppliers s on c.code=9+s.supplier_code where c.game_save_id=@sid;
insert into chat_messages(game_save_id,conversation_id,body,mine,is_read,day,minute)
 select @sid,id,'Selamat pagi, semangat hari Senin!',false,true,1,480 from chat_conversations where game_save_id=@sid and code<7;
insert into chat_messages(game_save_id,conversation_id,body,mine,is_read,day,minute)
 select @sid,c.id,coalesce(s.opening,e.opening),false,c.code not in (0,2,5),1,480 from chat_conversations c left join employees e on e.employee_code=c.code left join suppliers s on c.code=s.supplier_code+9 where c.game_save_id=@sid;
insert into calendar_events(game_save_id,day,label,purchase_request_id)
 select @sid,date '2026-01-05'+deadline_day-1+2*((deadline_day-1)/5),pr_number||' · '||title,id from purchase_requests where game_save_id=@sid;
insert into calendar_events(game_save_id,day,label)
 select @sid,date '2026-01-05'+d*7,l from generate_series(0,4) d cross join unnest(array['09:30 · Meeting PT Awan Komputindo','13:00 · Approval Pak Bambang','15:00 · Pengiriman sampel']) l;
insert into sticky_notes(game_save_id,code,body,color,x,y,pinned,checklist) values (@sid,1,E'To-do hari ini:\n- Cek email\n- Follow up supplier\n- Minta approval Pak Bambang\n- Jangan lupa makan siang','#ffe690',9999,24,true,false);
insert into virtual_files(game_save_id,folder,name,content) select @sid,* from (values
('Purchase Requests','PR-1001.txt','Laptop karyawan baru × 10 · Rp120.000.000'),
('Quotations','Laptop.txt','PT Awan Komputindo · Rp109.500.000'),
('Purchase Orders','PO Template.txt','PT Sinar Karya Nusantara · Vendor ____ · Total ____'),
('Supplier Documents','Supplier Directory.txt',(select string_agg(company_name||' · '||contact_person,chr(10) order by supplier_code) from suppliers)),
('Reports','Budget.txt','Opening allocation · Rp150.000.000'),
('Personal Documents','Employee ID.txt',(select name||' · '||employee_id from players where game_save_id=@sid))) x;
insert into virtual_files(game_save_id,folder,name,content)
 select @sid,'Purchase Orders','Contoh PO-'||r.code||'.txt','CONTOH · '||s.company_name||' · '||r.title||' · Rp'||q.total_amount
 from purchase_requests r join request_templates t using(code) join suppliers s on s.supplier_code=t.vendor join request_for_quotations f on f.purchase_request_id=r.id join quotations q on q.rfq_id=f.id and q.supplier_id=s.id where r.game_save_id=@sid and r.code<8;
insert into game_events(game_save_id,scheduled_day,scheduled_minute,event_type,occurrence,payload)
 select @sid,d,m,k,d||'-'||m,jsonb_build_object('app',a,'body',b,'contact',c)
 from generate_series(1,30) d cross join (values
 (480,'TUTORIAL_TRIGGERED','OfficeChat','Dimas: Selamat datang di tim Procurement!',5),
 (490,'EMAIL_RECEIVED','MailBox','Budi: Spesifikasi laptop sudah saya konfirmasi. Tolong cek PR-1001 ya.',2),
 (510,'CHAT_RECEIVED','OfficeChat','Laptopnya bisa dikirim Jumat, kan?',2),
 (540,'SUPPLIER_MESSAGE','OfficeChat','Pagi, saya Rina. Mau saya bantu cek harga?',9),
 (570,'MEETING_REMINDER','Calendar','Saatnya rapat dengan supplier.',5),
 (600,'EMAIL_RECEIVED','MailBox','Bu Ratna: Mohon lampirkan bukti penawaran sebelum pengajuan.',1),
 (650,'CHAT_RECEIVED','OfficeChat','Ada revisi spesifikasi? Kabari saya ya.',2),
 (690,'APPROVAL_UPDATED','ProcureERP','Pak Bambang mau rapat. Cek antrean approval.',0),
 (720,'LUNCH_REMINDER','Calendar','Sudah jam makan siang. Jangan lupa istirahat!',5),
 (780,'SUPPLIER_MESSAGE','SupplierHub','Penawaran terbaru sudah saya kirim.',9),
 (840,'CHAT_RECEIVED','OfficeChat','Gudang siap terima barang sampai jam empat.',4),
 (900,'DELIVERY_REMINDER','Calendar','Cek pengiriman sampel hari ini.',4),
 (930,'PURCHASE_REQUEST_CREATED','ProcureERP','Cek permintaan yang mendekati tenggat.',5),
 (990,'END_DAY_WARNING','Notes','Setengah jam lagi pulang. Sudah follow up semua?',5),
 (1020,'WORKDAY_COMPLETED','Finance','Laporan harian sudah siap.',5)
 ) events(m,k,a,b,c) where d=1 or k not in ('TUTORIAL_TRIGGERED','EMAIL_RECEIVED','CHAT_RECEIVED','SUPPLIER_MESSAGE');


