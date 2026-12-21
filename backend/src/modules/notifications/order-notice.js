'use strict';
function orderNotice(state, payment, am) {
  if (state === 'cancelled') return am ? 'የሱቅ ትዕዛዝዎ ተሰርዟል።' : 'Your shop order was cancelled.';
  if (state === 'collected') return am ? 'የሱቅ ትዕዛዝዎ ተረክበዋል።' : 'Your shop order was collected.';
  if (state === 'ready_for_pickup') return am ? 'የሱቅ ትዕዛዝዎ ለመውሰድ ዝግጁ ነው።' : 'Your shop order is ready for pickup at the daycare.';
  if (payment === 'paid') return am ? 'የሱቅ ትዕዛዝዎ ክፍያ ተሳክቷል።' : 'Payment successful. Your shop order is paid.';
  if (payment === 'failed') return am ? 'ክፍያው አልተሳካም። ትዕዛዝዎን ይመልከቱ።' : 'Shop payment failed. Open your order to check the details.';
  if (payment === 'pending') return am ? 'የሱቅ ክፍያዎ ማረጋገጫ ይጠብቃል።' : 'Your shop payment is awaiting confirmation.';
  if (state === 'confirmed') return am ? 'የሱቅ ትዕዛዝዎ ተረጋግጧል።' : 'Your shop order is confirmed.';
  return am ? 'የሱቅ ትዕዛዝዎ ደርሷል።' : 'Your shop order has been placed.';
}
module.exports = { orderNotice };
