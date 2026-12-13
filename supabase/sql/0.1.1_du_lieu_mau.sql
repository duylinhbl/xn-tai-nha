-- 0.1.1 Danh mục mẫu để chạy thử (GIÁ GIẢ: đồng bộ cột Giá DV từ HIS trước khi dùng thật)
-- HOÀN TÁC: delete from dm_dich_vu; delete from dm_cau_hoi_suc_khoe; delete from dm_dieu_khoan; delete from cau_hinh_phu_thu;
insert into cau_hinh_phu_thu (ty_le_phu_thu, ty_le_nguoi_thuc_hien, ty_le_bac_si, so_gio_cho_phan_hoi) values (20, 14, 6, 24);
insert into dm_dich_vu (ma_his, ten, nhom, don_gia, can_tu_van) values
 ('GIA-CTM','Tổng phân tích tế bào máu (công thức máu)','thuong_quy',55000,false),
 ('GIA-MLANG','Máu lắng','thuong_quy',35000,false),
 ('GIA-ABO','Nhóm máu ABO, Rh','thuong_quy',45000,false),
 ('GIA-PT','PT (thời gian prothrombin)','thuong_quy',60000,false),
 ('GIA-APTT','APTT','thuong_quy',50000,false),
 ('GIA-GLU','Glucose','thuong_quy',30670,false),
 ('GIA-HBA1C','HbA1c','thuong_quy',110000,false),
 ('GIA-URE','Urê','thuong_quy',27000,false),
 ('GIA-CRE','Creatinin','thuong_quy',27000,false),
 ('GIA-AST','AST (GOT)','thuong_quy',27000,false),
 ('GIA-ALT','ALT (GPT)','thuong_quy',27000,false),
 ('GIA-GGT','GGT','thuong_quy',30000,false),
 ('GIA-AU','Acid uric','thuong_quy',27000,false),
 ('GIA-CHOL','Cholesterol toàn phần','thuong_quy',30000,false),
 ('GIA-TG','Triglycerid','thuong_quy',30000,false),
 ('GIA-HDL','HDL-C','thuong_quy',30000,false),
 ('GIA-DGD','Điện giải đồ (Na, K, Cl)','thuong_quy',60000,false),
 ('GIA-CRP','CRP','thuong_quy',60000,false),
 ('GIA-NT','Tổng phân tích nước tiểu','thuong_quy',40000,false),
 ('GIA-HBSAG','HBsAg','tam_soat',75000,false),
 ('GIA-HCV','HCV Ab','tam_soat',90000,false),
 ('GIA-HP','H. pylori Ab (test nhanh)','tam_soat',85000,false),
 ('GIA-AFP','AFP','tam_soat',105000,false),
 ('GIA-CEA','CEA','tam_soat',113500,false),
 ('GIA-PSA','PSA (nam)','tam_soat',120000,false),
 ('GIA-TSH','TSH','cao_cap',90000,false),
 ('GIA-FT3','Free T3','cao_cap',90000,false),
 ('GIA-FT4','Free T4','cao_cap',90000,false),
 ('GIA-HBVPCR','HBV tải lượng (PCR)','cao_cap',650000,true),
 ('GIA-HCVPCR','HCV tải lượng (PCR)','cao_cap',900000,true),
 ('GIA-NIPTPRO','NIPT Pro','cao_cap',5980000,true);
insert into dm_cau_hoi_suc_khoe (thu_tu, noi_dung, kieu, lua_chon, la_bat_buoc) values
 (1,'Anh/chị đã nhịn ăn từ 8 giờ trở lên chưa (nếu làm xét nghiệm đường, mỡ máu)?','co_khong','[]',true),
 (2,'Anh/chị có đang dùng thuốc chống đông (aspirin, warfarin…) không?','co_khong','[]',true),
 (3,'Anh/chị có bệnh mạn tính nào sau đây?','chon_nhieu','["Tăng huyết áp","Đái tháo đường","Bệnh gan","Bệnh thận","Bệnh tim","Không có"]',true),
 (4,'Anh/chị có đang mang thai không?','chon_mot','["Có","Không","Không áp dụng"]',true),
 (5,'Mục đích xét nghiệm','chon_mot','["Kiểm tra sức khỏe định kỳ","Theo dõi bệnh đang điều trị","Bác sĩ chỉ định","Khác"]',true),
 (6,'Triệu chứng hoặc điều anh/chị muốn bác sĩ lưu ý','nhap_chu','[]',false);
insert into dm_dieu_khoan (phien_ban, noi_dung) values ('1','Tôi đồng ý để Bệnh viện Đa khoa Cao su Dầu Tiếng thu thập và xử lý thông tin cá nhân, thông tin sức khỏe của tôi trong ứng dụng này để đặt lịch, lấy mẫu, trả kết quả xét nghiệm và tư vấn. Dữ liệu chỉ nhân viên được giao việc mới xem được, mọi lần xem đều được ghi lại. Tôi có quyền xem, sửa, yêu cầu xoá dữ liệu của mình theo quy định của pháp luật về bảo vệ dữ liệu cá nhân.');
