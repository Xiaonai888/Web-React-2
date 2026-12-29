// Proposed display configuration only; production rewards must come from server.
export const rewards = [
 ['coin',50,4500],['coin',100,3000],['coin',200,1500],['coin',300,500],['coin',500,200],['coin',1000,50],['coin',2000,9],['coin',5000,1],['voucher',1,200],['voucher',2,40]
].map(([type,amount,weight])=>({id:`${type}-${amount}`,type,amount,weight}));
export const icons={coin:'/assets/Icons/Shadow%20Coin.svg',voucher:'/assets/Icons/Voucher.svg'};
export const rewardLabel=r=>`${r.amount.toLocaleString()} ${r.type==='coin'?'Coins':r.amount===1?'Voucher':'Vouchers'}`;
