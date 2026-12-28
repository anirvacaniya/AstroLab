// Only the four natal pillars have fixed positions. Timing layers have none.
;(function(R) {
  'use strict';
  const order = ['年','月','日','时'];
  R.natalSpacing = (left, right) => {
    const a = order.indexOf(left), b = order.indexOf(right);
    if (a < 0 || b < 0 || a === b) return '';
    return Math.abs(a - b) === 1 ? '相邻' : '隔位';
  };
})(AstroReport);
