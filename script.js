var SHEET_ID = "1VPGJCosjRS3_rngAQCzzvHm6IC87uPhPlBoyvPhuXQI";
var box = document.getElementById('box');
var fsBtn = document.getElementById('fs-btn');
var vid1 = document.getElementById('vid1');
var vid2 = document.getElementById('vid2');
var logo = document.getElementById('logo');
var bg = document.getElementById('bg');
var promoBox = document.getElementById('promo-box');
var promoImg = document.getElementById('promo-img');
var promoTitle = document.getElementById('promo-title');

var activeVid = vid1;
var standbyVid = vid2;
var curUrl = "";
var preloadedRawUrl = "";
var userUnmuted = false;

var lastLogo = "";
var lastGif = "";
var lastPromo = "";

// Функция переключения полноэкранного режима
function toggleFullscreen() {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        if (box.requestFullscreen) {
            box.requestFullscreen().catch(function() {});
        } else if (box.webkitRequestFullscreen) {
            box.webkitRequestFullscreen();
        }
    } else {
        if (document.exitFullscreen) {
            document.exitFullscreen().catch(function() {});
        } else if (document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
        }
    }
}

fsBtn.onclick = function(e) {
    e.stopPropagation();
    userUnmuted = true;
    activeVid.muted = false;
    toggleFullscreen();
};

box.ondblclick = function() {
    toggleFullscreen();
};

box.onclick = function() {
    userUnmuted = true;
    activeVid.muted = false;
    standbyVid.muted = false;
    if (activeVid.paused && curUrl !== "") {
        activeVid.play().catch(function() {});
    }
};

document.addEventListener('keydown', function(e) {
    if (e.code === 'Space' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
    }
});
document.addEventListener('contextmenu', function(e) {
    e.preventDefault();
});

function setupGuard(v) {
    v.onpause = function() {
        if (v === activeVid && curUrl !== "" && v.style.display !== 'none') {
            v.play().catch(function() {});
        }
    };
}
setupGuard(vid1);
setupGuard(vid2);

async function getMediaLink(url) {
    if (!url) return "";
    var cleanUrl = url.trim();
    if (cleanUrl.indexOf("yandex") === -1 && cleanUrl.indexOf("yadi.sk") === -1) return cleanUrl;
    var yaApi = "https://cloud-api." + "yandex" + ".net/v1/disk/public/resources/download?public_key=" + encodeURIComponent(cleanUrl);
    var res = await fetch(yaApi);
    if (!res.ok) throw new Error("Яндекс Диск HTTP " + res.status);
    var data = await res.json();
    return data.href || cleanUrl;
}

function getCellVal(cell) {
    if (!cell) return "";
    if (cell.f) return String(cell.f).trim();
    if (cell.v !== null && cell.v !== undefined) {
        var s = String(cell.v).trim();
        var m = s.match(/Date\(\d+,\d+,\d+,(\d+),(\d+),(\d+)\)/);
        if (m) {
            m.shift();
            return m.join(':');
        }
        return s;
    }
    return "";
}

function toSec(t) {
    if (!t) return -1;
    var p = t.trim().replace(/\./g, ':').split(':');
    if (p.length < 2) return -1;
    var h = parseInt(p.shift(), 10) || 0;
    var m = parseInt(p.shift(), 10) || 0;
    var s = (p.length > 0) ? (parseInt(p.shift(), 10) || 0) : 0;
    return h * 3600 + m * 60 + s;
}

function applyOffset(v, offsetSec) {
    if (offsetSec > 2) {
        setTimeout(function() {
            if (v.readyState >= 2) {
                v.currentTime = offsetSec;
            }
        }, 1200);
    }
}

function playOnActive(directUrl, offsetSec) {
    activeVid.src = directUrl;
    activeVid.muted = !userUnmuted;
    activeVid.load();
    activeVid.play().then(function() {
        applyOffset(activeVid, offsetSec);
    }).catch(function() {
        activeVid.muted = true;
        activeVid.play().then(function() {
            applyOffset(activeVid, offsetSec);
        });
    });
}

function switchToPreloaded(offsetSec) {
    var oldActive = activeVid;
    activeVid = standbyVid;
    standbyVid = oldActive;

    activeVid.style.zIndex = "2";
    activeVid.style.display = "block";
    activeVid.muted = !userUnmuted;
    if (offsetSec > 1 && activeVid.readyState >= 2) {
        activeVid.currentTime = offsetSec;
    }
    activeVid.play().catch(function() {
        activeVid.muted = true;
        activeVid.play();
    });

    standbyVid.pause();
    standbyVid.style.zIndex = "1";
    standbyVid.style.display = "none";
    standbyVid.removeAttribute('src');
    standbyVid.load();
    preloadedRawUrl = "";
}

window.google = window.google || {};
window.google.visualization = window.google.visualization || {};
window.google.visualization.Query = {
    setResponse: async function(resp) {
        try {
            if (!resp || !resp.table || !resp.table.rows) return;
            var rows = resp.table.rows;

            if (resp.reqId === "1") {
                if (rows.length > 0) {
                    var firstRow = rows.shift();
                    var cells = firstRow.c || [];
                    cells.shift();
                    var rawLogo = getCellVal(cells.shift());
                    var rawGif = getCellVal(cells.shift());
                    var rawPromo = getCellVal(cells.shift());

                    if (rawLogo && rawLogo !== lastLogo) {
                        lastLogo = rawLogo;
                        logo.src = await getMediaLink(rawLogo);
                        logo.style.display = 'block';
                    }
                    if (rawGif && rawGif !== lastGif) {
                        lastGif = rawGif;
                        bg.style.backgroundImage = "url('" + await getMediaLink(rawGif) + "')";
                    }
                    if (rawPromo && rawPromo !== lastPromo) {
                        lastPromo = rawPromo;
                        promoImg.src = await getMediaLink(rawPromo);
                    }
                }
                return;
            }

            rows.shift();
            var now = new Date();
            var msk = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + 3 * 3600000);
            var nowSec = msk.getHours() * 3600 + msk.getMinutes() * 60 + msk.getSeconds();

            var found = null;
            var nextProgram = null;

            while (rows.length > 0) {
                var rObj = rows.shift();
                var c = rObj.c || [];
                if (c.length < 4) continue;

                var start = toSec(getCellVal(c.shift()));
                var title = getCellVal(c.shift());
                var url = getCellVal(c.shift());
                var dur = toSec(getCellVal(c.shift()));

                if (start >= 0 && dur > 0 && url && nowSec >= start && nowSec < start + dur) {
                    found = { title: title, url: url, offset: nowSec - start, remaining: (start + dur) - nowSec };
                    if (rows.length > 0) {
                        var nextObj = rows.shift();
                        var nc = nextObj.c || [];
                        nc.shift();
                        var nt = getCellVal(nc.shift());
                        var nu = getCellVal(nc.shift());
                        var nd = toSec(getCellVal(nc.shift()));
                        if (nt || nu) {
                            nextProgram = { 
                                title: nt || "Технический перерыв", 
                                url: nu,
                                duration: nd > 0 ? nd : 0
                            };
                        }
                    }
                    break;
                }
            }

            if (found) {
                bg.style.display = 'none';
                activeVid.style.display = 'block';

                if (curUrl !== found.url) {
                    curUrl = found.url;
                    if (preloadedRawUrl === found.url && standbyVid.readyState >= 2) {
                        switchToPreloaded(found.offset);
                    } else {
                        var directLink = await getMediaLink(found.url);
                        playOnActive(directLink, found.offset);
                    }
                } else if (Math.abs(activeVid.currentTime - found.offset) > 4 && activeVid.readyState >= 2) {
                    activeVid.currentTime = found.offset;
                }

                var preloadLeadTime = 20;
                if (nextProgram && nextProgram.duration > 1800) {
                    preloadLeadTime = 90;
                } else if (nextProgram && nextProgram.duration > 300) {
                    preloadLeadTime = 45;
                }

                if (found.remaining <= preloadLeadTime && nextProgram && nextProgram.url && preloadedRawUrl !== nextProgram.url) {
                    preloadedRawUrl = nextProgram.url;
                    var nextDirect = await getMediaLink(nextProgram.url);
                    standbyVid.src = nextDirect;
                    standbyVid.muted = true;
                    standbyVid.load();
                }

                if (found.remaining <= 60 && lastPromo) {
                    promoTitle.innerText = nextProgram ? nextProgram.title : "Технический перерыв";
                    promoBox.style.display = 'block';
                    setTimeout(function() { promoBox.classList.add('show'); }, 50);
                } else {
                    promoBox.classList.remove('show');
                    setTimeout(function() { if (!promoBox.classList.contains('show')) promoBox.style.display = 'none'; }, 500);
                }
            } else {
                curUrl = "";
                preloadedRawUrl = "";
                activeVid.pause();
                activeVid.style.display = 'none';
                standbyVid.pause();
                standbyVid.style.display = 'none';
                promoBox.classList.remove('show');
                promoBox.style.display = 'none';
                bg.style.display = 'block';
            }
} catch (err) {
console.error(err);
}
}
};
function loadSheet(sheetName, reqId, scriptId) {
var old = document.getElementById(scriptId);
if (old) old.remove();
var s = document.createElement('script');
s.id = scriptId;
var host = "https://docs." + "google" + ".com/spreadsheets/d/";
s.src = host + SHEET_ID + "/gviz/tq?headers=0&tqx=reqId:" + reqId + "&sheet=" + encodeURIComponent(sheetName) + "&t=" + Date.now();
document.body.appendChild(s);
}
function sync() {
loadSheet("Настройки", "1", "s-set");
setTimeout(function() { loadSheet("Эфир", "0", "s-air"); }, 250);
}
sync();
setInterval(sync, 3000);
