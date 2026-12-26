/**
 * NGUYÊN VĂN 03 Consent UI & Nhãn AI từ docs/ai-context/PRODUCT_AND_SCREENS.md (BA-DOC-05 Mục 5.2).
 * TUYỆT ĐỐI KHÔNG tự ý sửa ý nghĩa pháp lý hoặc tích chọn sẵn.
 */

export const CONSENT_POLICY_VERSION = 'v1.0' as const;

export const CONSENT_1_BEHAVIOR = {
  type: 'BEHAVIOR_SESSION' as const,
  policyVersion: CONSENT_POLICY_VERSION,
  title: 'Cho phép ghi nhận thao tác ẩn danh để gợi ý phối đồ tốt hơn?',
  body: 'Cửa hàng sử dụng mã phiên ngẫu nhiên (session_id) để ghi nhận các thao tác xem sản phẩm, chọn màu/size, hỏi trợ lý AI, thử đồ và thêm giỏ hàng nhằm cải thiện gợi ý ngay trong cửa hàng này. Chúng tôi KHÔNG theo dõi bạn sang website khác và KHÔNG bán dữ liệu cho bên quảng cáo. Bạn có thể từ chối hoặc rút lại sự đồng ý bất kỳ lúc nào. Dữ liệu hành vi phục vụ thống kê xu hướng tối đa 30 ngày.',
  denyLabel: 'Từ chối',
  grantLabel: 'Đồng ý',
} as const;

export const CONSENT_2_AR_CAMERA = {
  type: 'AR_CAMERA_LOCAL' as const,
  policyVersion: CONSENT_POLICY_VERSION,
  title: 'Bật camera để ướm nhanh áo trực tiếp trên trình duyệt',
  body: 'Tính năng AR Overlay sử dụng MediaPipe Pose chạy 100% cục bộ trên thiết bị của bạn để căn chỉnh mẫu áo theo khung vai và hông. Hệ thống KHÔNG ghi hình, KHÔNG tải video thô lên máy chủ hay bên thứ ba. Đèn camera sẽ tự tắt ngay khi bạn đóng màn hình hoặc chuyển trang. Kết quả ướm thử và ước lượng size sơ bộ chỉ mang tính tham khảo.',
  denyLabel: 'Không bật camera',
  grantLabel: 'Đồng ý bật Camera',
} as const;

export const CONSENT_3_VTON_PHOTO = {
  type: 'VTON_PHOTO_TEMP' as const,
  policyVersion: CONSENT_POLICY_VERSION,
  label:
    'Tôi đồng ý gửi 01 ảnh cá nhân này tới máy chủ AI nội bộ của hệ thống (mô hình mã nguồn mở tự triển khai FASHN VTON v1.5) để tạo ảnh mô phỏng thử đồ. Ảnh không được gửi sang bất kỳ dịch vụ AI thương mại bên ngoài nào, không được dùng để huấn luyện lại mô hình và sẽ tự động xóa sau tối đa 24 giờ. Tôi có thể bấm [Xóa ảnh ngay] sau khi xem xong.',
  cancelLabel: 'Hủy',
  confirmLabel: 'Tôi đồng ý & Tạo ảnh',
} as const;

export const VTON_AI_DISCLAIMER_LABEL =
  'Ảnh mô phỏng tạo bởi AI – Chỉ mang tính tham khảo về kiểu dáng và phối màu (không thay thế cam kết form vải thực tế).' as const;
