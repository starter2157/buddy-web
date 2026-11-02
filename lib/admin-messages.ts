/**
 * Thai sentences shared by the admin API and the admin screen.
 *
 * They live in a module of their own, with no imports, because the admin board
 * is a client component: importing them from the server-side roster module
 * would drag its Supabase and matching code into the browser bundle.
 */

export const ROSTER_LOCKED =
  'ผลการจับคู่ยืนยันแล้ว หากต้องการเพิ่มหรือลบผู้เข้าร่วม ให้สุ่มใหม่ก่อน';

export const CANNOT_DELETE_SELF =
  'ลบบัญชีของตัวเองที่นี่ไม่ได้ ใช้ปุ่ม “ออกจากกิจกรรม” เพื่อถอนตัวเองออกจากการจับคู่';

export const PERSON_NOT_FOUND = 'ไม่พบผู้เข้าร่วมคนนี้';

export const NOT_REGISTERED_YOURSELF = 'คุณยังไม่ได้ลงทะเบียนเข้าร่วมกิจกรรม';
