import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {startTestServer} from './support/app-server.js';

let app;
before(async () => { app = await startTestServer(); });
after(async () => { await app.stop(); });

test('GET /api/bookings?owner= lọc đúng lịch theo người đặt', async () => {
  assert.equal((await app.book({owner: 'Nam', date: '2099-08-01', title: 'Lịch của Nam'})).status, 201);
  assert.equal((await app.book({owner: 'Lan', date: '2099-08-02', title: 'Lịch của Lan'})).status, 201);

  const response = await app.api('/api/bookings?owner=Lan');
  assert.equal(response.status, 200);
  assert.ok(response.body.length >= 1);
  assert.ok(response.body.every((item) => item.owner === 'Lan'));
  assert.ok(response.body.some((item) => item.title === 'Lịch của Lan'));
});

test('GET /api/rooms?date= chỉ trả bookedSlots của lịch đang đặt, bỏ qua lịch đã hủy', async () => {
  assert.equal((await app.book({roomId: 1, date: '2099-09-01', startTime: '09:00', endTime: '10:00', title: 'Slot giữ'})).status, 201);
  assert.equal((await app.book({roomId: 1, date: '2099-09-01', startTime: '14:00', endTime: '15:00', title: 'Slot hủy'})).status, 201);

  const toCancel = (await app.listBookings()).find((item) => item.title === 'Slot hủy');
  assert.equal((await app.api(`/api/bookings/${toCancel.id}/cancel`, 'PATCH', {scope: 'single'})).status, 200);

  const response = await app.api('/api/rooms?date=2099-09-01');
  assert.equal(response.status, 200);
  const room1 = response.body.find((room) => room.id === 1);
  assert.deepEqual(room1.bookedSlots, [{startTime: '09:00', endTime: '10:00'}]);
});

test('POST /api/bookings lặp hàng tuần với skipConflicts: true bỏ qua tuần trùng và tạo các tuần trống', async () => {
  assert.equal((await app.book({roomId: 1, date: '2099-10-12', title: 'Chặn tuần 2'})).status, 201);

  const response = await app.book({
    roomId: 1,
    date: '2099-10-05',
    title: 'Chuỗi bỏ qua trùng',
    repeatWeekly: true,
    weeks: 3,
    skipConflicts: true,
  });

  assert.equal(response.status, 201);
  assert.equal(response.body.createdCount, 2);
  assert.ok(response.body.seriesId);
  assert.deepEqual(response.body.dates, ['2099-10-05', '2099-10-19']);
});

test('PATCH /api/bookings/:id/cancel với scope following chỉ hủy từ buổi đó trở đi trong chuỗi', async () => {
  const created = await app.book({
    roomId: 2,
    date: '2099-11-02',
    title: 'Chuỗi hủy sau',
    repeatWeekly: true,
    weeks: 3,
  });
  assert.equal(created.status, 201);

  const seriesItems = (await app.listBookings()).filter((item) => item.seriesId === created.body.seriesId);
  assert.equal(seriesItems.length, 3);

  const secondBooking = seriesItems[1];
  const cancelRes = await app.api(`/api/bookings/${secondBooking.id}/cancel`, 'PATCH', {scope: 'following'});
  assert.equal(cancelRes.status, 200);
  assert.deepEqual(cancelRes.body.cancelledIds, [seriesItems[1].id, seriesItems[2].id]);

  const afterItems = (await app.listBookings()).filter((item) => item.seriesId === created.body.seriesId);
  assert.equal(afterItems[0].status, 'booked');
  assert.equal(afterItems[1].status, 'cancelled');
  assert.equal(afterItems[2].status, 'cancelled');
});
