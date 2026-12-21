export const adminLoginErrors = {
  invalid: 'Mật khẩu chưa đúng.',
  rate: 'Đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 15 phút.',
  unavailable:
    'Chưa thể đăng nhập. Kiểm tra cấu hình quản trị và kho lưu trữ rồi thử lại.',
  request: 'Yêu cầu đăng nhập không hợp lệ. Hãy thử lại.',
} as const;
export type AdminLoginError = keyof typeof adminLoginErrors;
