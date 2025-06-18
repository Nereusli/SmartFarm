export function myScroll(element, options = {}) {
    const defaults = {
      speed: 60,
      rowHeight: 24,
    };
  
    const opts = { ...defaults, ...options };
    const sh = opts.rowHeight;
    const speed = opts.speed;
  
    const obj = element instanceof HTMLElement ? element : document.querySelector(element);
    if (!obj) {
      console.error('Element not found for myScroll');
      return;
    }
  
    const ul = obj.querySelector('ul');
    if (!ul) {
      console.error('No <ul> found inside element for myScroll');
      return;
    }
  
    let intId = null;
  
    function marquee() {
      const currentMarginTop = parseInt(getComputedStyle(ul).marginTop) || 0;
      ul.style.marginTop = `${currentMarginTop - 1}px`;
  
      const s = Math.abs(currentMarginTop);
      if (s >= sh) {
        const firstLi = ul.querySelector('li');
        if (firstLi) {
          ul.appendChild(firstLi);
          ul.style.marginTop = '0px';
        }
      }
    }
  
    function startScroll() {
      if (ul.offsetHeight <= obj.offsetHeight) {
        clearInterval(intId);
        return;
      }
      marquee();
    }
  
    intId = setInterval(startScroll, speed);
  
    obj.addEventListener('mouseenter', () => {
      clearInterval(intId);
    });
  
    obj.addEventListener('mouseleave', () => {
      intId = setInterval(startScroll, speed);
    });
  }