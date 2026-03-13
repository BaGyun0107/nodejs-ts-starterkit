import { customAlphabet } from 'nanoid';

// 가독성 좋은 문자셋 (Crockford Base32)
const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const nanoid = customAlphabet(alphabet, 6); // 6자리 난수

export const generateOrderNo = (): string => {
  // 날짜(YYMMDD) + 난수(6자리) 조합
  // 예: 260130-X92A1B
  const date = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `${date}-${nanoid()}`;
};
