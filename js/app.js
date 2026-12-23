/**
 * Main application: data loading, tab routing, rendering.
 * Uses safe DOM methods (createElement + textContent) for all dynamic content.
 */
var App = {
    data: {
        models: [],
        benchmarks: [],
        scores: [],
        sota: {},
        leaderboards: {},
        changelog: [],
        history: {},
        enrichment: null,
        hfMetadata: null
    },

    // Leaderboard sort state
    _lbSort: { column: 'value', ascending: false },

    init: function() {
        var self = this;
        this.loadData().then(function() {
            self.setupTabs();
            self.setupFilters();
            self.setupExplorer();
            // Tab-specific modules (Comparison, CyberCoding, Sovereign,
            // PhysicalAI, Timeline, AI4S, MedicalAI, Agent, ImageGen,
            // VideoGen, FrontierCompare) are no longer eagerly initialized
            // here. They're code-split: App._loadTabModule(tabId) injects
            // <script> tags on the first activation of that tab, then calls
            // the module's init() (with current scores, which may be empty
            // until _ensureScores resolves; re-init runs once scores arrive).
            Modal.init();

            // Global GraphRAG search form (top bar).
            var gsForm = document.getElementById('global-search-form');
            var gsInput = document.getElementById('global-search');
            if (gsForm && gsInput) {
                gsForm.addEventListener('submit', function(e) {
                    e.preventDefault();
                    var q = gsInput.value.trim();
                    if (!q) return;
                    if (typeof GraphRAG !== 'undefined' && GraphRAG.runQuery) {
                        GraphRAG.runQuery(q);
                    } else {
                        self.setTab('graphrag');
                    }
                });
                // Debounced live search after 400ms of stop-typing for queries ≥3 chars.
                var deb = null;
                gsInput.addEventListener('input', function() {
                    if (deb) clearTimeout(deb);
                    var q = gsInput.value.trim();
                    if (q.length < 3) return;
                    deb = setTimeout(function() {
                        if (typeof GraphRAG !== 'undefined' && GraphRAG.runQuery) GraphRAG.runQuery(q);
                    }, 400);
                });
            }

            // Frontier Compare category filter
            var fcCat = document.getElementById('fc-category');
            var fcBtn = document.getElementById('fc-render');
            if (fcCat && fcBtn) {
                fcBtn.addEventListener('click', function() {
                    FrontierCompare.render(fcCat.value);
                });
            }
            // Hash-based routing: #overview, #leaderboard, #trends, etc.
            // Also check ?model=X / ?benchmark=X / ?vendor=X query params (for deep-link sharing)
            self._navigateFromUrl();
            window.addEventListener('hashchange', function() { self._navigateToHash(); });

            // Watchlist button
            document.addEventListener('DOMContentLoaded', function() {
                var wlBtn = document.getElementById('watchlist-btn');
                if (wlBtn) {
                    wlBtn.addEventListener('click', function(e) {
                        e.stopPropagation();
                        var existing = document.getElementById('watchlist-panel');
                        if (existing) {
                            existing.parentNode.removeChild(existing);
                            return;
                        }

                        // Build watchlist panel
                        var watched = [];
                        for (var i = 0; i < localStorage.length; i++) {
                            var k = localStorage.key(i);
                            if (k && k.indexOf('watchlist:') === 0 && localStorage.getItem(k) === '1') {
                                watched.push(k.replace('watchlist:', ''));
                            }
                        }

                        var panel = document.createElement('div');
                        panel.id = 'watchlist-panel';
                        panel.className = 'fixed top-14 right-4 z-50 bg-gray-900 border border-gray-700 rounded-lg shadow-xl w-80 max-h-[70vh] overflow-y-auto';

                        var hd = document.createElement('div');
                        hd.className = 'flex justify-between items-center px-4 py-2 border-b border-gray-700';
                        var title = document.createElement('h3');
                        title.className = 'text-sm font-semibold text-gray-200';
                        title.textContent = '★ Watchlist (' + watched.length + ')';
                        hd.appendChild(title);
                        var closeBtn = document.createElement('button');
                        closeBtn.className = 'text-gray-500 hover:text-gray-200 text-lg';
                        closeBtn.textContent = '\xd7';
                        closeBtn.title = 'Close';
                        closeBtn.addEventListener('click', function() {
                            panel.parentNode.removeChild(panel);
                        });
                        hd.appendChild(closeBtn);
                        panel.appendChild(hd);

                        if (watched.length === 0) {
                            var empty = document.createElement('div');
                            empty.className = 'p-4 text-xs text-gray-500';
                            empty.textContent = 'No models watched yet. Open any model and click ☆ Watch to add.';
                            panel.appendChild(empty);
                        } else {
                            var ul = document.createElement('ul');
                            ul.className = 'divide-y divide-gray-800';
                            watched.forEach(function(mid) {
                                var m = (App.data.models || []).find(function(x) { return x.id === mid; });
                                var li = document.createElement('li');
                                li.className = 'px-3 py-2 hover:bg-gray-800 cursor-pointer flex items-center justify-between';
                                li.addEventListener('click', function(ev) {
                                    if (ev.target.tagName === 'BUTTON') return;
                                    panel.parentNode.removeChild(panel);
                                    if (typeof Modal !== 'undefined' && Modal.showModel) Modal.showModel(mid);
                                });

                                var info = document.createElement('div');
                                info.className = 'flex-1 min-w-0';
                                var nm = document.createElement('div');
                                nm.className = 'text-sm text-blue-400 truncate';
                                nm.textContent = m ? m.name : mid;
                                info.appendChild(nm);
                                var meta = document.createElement('div');
                                meta.className = 'text-xs text-gray-500 truncate';
                                meta.textContent = (m ? m.vendor : '?') + ' \xb7 ' + (m && m.type ? m.type : '');
                                info.appendChild(meta);
                                li.appendChild(info);

                                // Diff badge — has watched score changed since snapshot?
                                try {
                                    var snapStr = localStorage.getItem('watchlist-snap:' + mid);
                                    if (snapStr) {
                                        var snap = JSON.parse(snapStr);
                                        var changes = 0;
                                        (App.data.scores || []).forEach(function(s) {
                                            if (s.model_id !== mid) return;
                                            var old = snap.scores && snap.scores[s.benchmark_id];
                                            if (old != null && Math.abs(s.value - old) > 0.05) changes++;
                                        });
                                        if (changes > 0) {
                                            var badge = document.createElement('span');
                                            badge.className = 'bg-yellow-900 text-yellow-300 text-xs px-1.5 py-0.5 rounded ml-2';
                                            badge.textContent = changes + ' changed';
                                            li.appendChild(badge);
                                        }
                                    }
                                } catch (e) {}

                                var rmBtn = document.createElement('button');
                                rmBtn.className = 'text-gray-500 hover:text-red-400 text-xs ml-2';
                                rmBtn.textContent = '✕';
                                rmBtn.title = 'Remove from watchlist';
                                rmBtn.addEventListener('click', function(ev) {
                                    ev.stopPropagation();
                                    try {
                                        localStorage.removeItem('watchlist:' + mid);
                                        localStorage.removeItem('watchlist-snap:' + mid);
                                    } catch (e) {}
                                    li.parentNode.removeChild(li);
                                    title.textContent = '★ Watchlist (' + (watched.length - 1) + ')';
                                });
                                li.appendChild(rmBtn);

                                ul.appendChild(li);
                            });
                            panel.appendChild(ul);
                        }

                        // Footer
                        var footer = document.createElement('div');
                        footer.className = 'px-4 py-2 border-t border-gray-700 text-xs text-gray-500';
                        footer.textContent = 'Click model to open. ✕ to remove. Score changes since first watched are highlighted.';
                        panel.appendChild(footer);

                        document.body.appendChild(panel);

                        // Click-away to close
                        setTimeout(function() {
                            document.addEventListener('click', function closer(ev) {
                                if (panel.contains(ev.target)) return;
                                if (ev.target === wlBtn) return;
                                if (panel.parentNode) panel.parentNode.removeChild(panel);
                                document.removeEventListener('click', closer);
                            });
                        }, 0);
                    });
                }
            });
        });
    },

    _navigateFromUrl: function() {
        // Try query params first (?model=X, ?benchmark=X, ?vendor=X)
        try {
            var params = new URLSearchParams(window.location.search);
            var queryModel = params.get('model');
            var queryBench = params.get('benchmark');
            var queryVendor = params.get('vendor');
            if (queryModel && typeof Modal !== 'undefined' && Modal.showModel) {
                this._activateTab('overview');
                this.renderOverview();
                var qm = queryModel;
                setTimeout(function() { Modal.showModel(qm); }, 300);
                return;
            }
            if (queryBench && typeof Modal !== 'undefined' && Modal.showBenchmark) {
                this._activateTab('overview');
                this.renderOverview();
                var qb = queryBench;
                setTimeout(function() { Modal.showBenchmark(qb); }, 300);
                return;
            }
            if (queryVendor && typeof Modal !== 'undefined' && Modal.showVendor) {
                this._activateTab('overview');
                this.renderOverview();
                var qv = decodeURIComponent(queryVendor);
                setTimeout(function() { Modal.showVendor(qv); }, 300);
                return;
            }
            var queryCompare = params.get('compare');
            if (queryCompare) {
                // Switch to Comparison tab + pre-select models
                var modelIds = queryCompare.split(',').map(function(s) { return s.trim(); }).filter(Boolean);
                if (modelIds.length > 0) {
                    var tabBtn = document.getElementById('tabbtn-comparison');
                    if (tabBtn) tabBtn.click();
                    setTimeout(function() {
                        var msel = document.getElementById('cmp-models');
                        if (!msel) return;
                        Array.prototype.forEach.call(msel.options, function(o) { o.selected = false; });
                        modelIds.forEach(function(id) {
                            var found = Array.prototype.find.call(msel.options, function(o) { return o.value === id; });
                            if (found) found.selected = true;
                        });
                        if (typeof Comparison !== 'undefined' && Comparison.render) {
                            if (Comparison._updateCounters) Comparison._updateCounters();
                            Comparison.render();
                        }
                    }, 200);
                    return;
                }
            }
        } catch (e) { /* URLSearchParams not supported — fall through */ }
        // Fallback to hash-based routing
        this._navigateToHash();
    },

    _activateTab: function(tabName) {
        document.querySelectorAll('.tab-btn').forEach(function(b) { b.classList.remove('active'); });
        document.querySelectorAll('.tab-content').forEach(function(c) { c.classList.add('hidden'); });
        var btn = document.querySelector('.tab-btn[data-tab="' + tabName + '"]');
        if (btn) btn.classList.add('active');
        var tab = document.getElementById('tab-' + tabName);
        if (tab) tab.classList.remove('hidden');
    },

    _navigateToHash: function() {
        var hash = (window.location.hash || '').replace('#', '');
        if (!hash) { this._activateTab('overview'); this.renderOverview(); return; }

        // Check if it's a benchmark or model deep link: #bench/gpqa_diamond or #model/anthropic/claude-opus-4.7
        // Modal.showBenchmark/showModel/showVendor all read App.data.scores;
        // wait for _ensureScores() before opening so cold-load deep links
        // display real data instead of empty benchmark/score lists.
        if (hash.indexOf('bench/') === 0) {
            var benchId = hash.substring(6);
            var self = this;
            this._activateTab('overview');
            this.renderOverview();
            this._ensureScores().then(function() { Modal.showBenchmark(benchId); });
            return;
        }
        if (hash.indexOf('model/') === 0) {
            var modelId = hash.substring(6);
            var self = this;
            this._activateTab('overview');
            this.renderOverview();
            this._ensureScores().then(function() { Modal.showModel(modelId); });
            return;
        }
        if (hash.indexOf('vendor/') === 0) {
            var vendorName = decodeURIComponent(hash.substring(7));
            var self = this;
            this._activateTab('overview');
            this.renderOverview();
            this._ensureScores().then(function() { Modal.showVendor(vendorName); });
            return;
        }

        // Explorer deep link: #explore/model1,model2,...,modelN[?shared=1]
        // All comparison conditions are captured in the hash: the selected
        // model list plus the "공동 비교 사례" filter flag (?shared=1).
        if (hash.indexOf('explore/') === 0) {
            var rest = hash.substring(8);
            var qIdx = rest.indexOf('?');
            var query = qIdx >= 0 ? rest.substring(qIdx + 1) : '';
            var idsPart = qIdx >= 0 ? rest.substring(0, qIdx) : rest;
            var sharedOnly = /(^|&)shared=1(&|$)/.test(query);
            var ids = idsPart.split(',').filter(function(v) { return v; }).slice(0, 10);
            if (ids.length >= 2) {
                var self = this;
                this._activateTab('explorer');
                // Wait for scores to load — on cold-open the deep link fires
                // before scores/current.json has finished downloading, which
                // would produce an empty comparison. _ensureScores() returns a
                // cached Promise so this is cheap on repeat visits.
                self._ensureScores().then(function() {
                    self._compareCount = ids.length;
                    self._renderCompareSelectors();
                    ids.forEach(function(mid, i) {
                        var sel = document.getElementById('compare-model-' + i);
                        if (sel) sel.value = mid;
                    });
                    var cb = document.getElementById('compare-shared-only');
                    if (cb) cb.checked = sharedOnly;
                    var rows = Explorer.compare(ids, self.data.scores, self.data.benchmarks);
                    self._lastCompare = { modelIds: ids, rows: rows };
                    self._renderCompareTable();
                    Explorer.renderRadar('explorer-radar', ids, self.data.models, self.data.scores, self.data.benchmarks);
                });
                return;
            }
        }

        // Leaderboard with query: #leaderboard?cat=...&q=...
        if (hash.indexOf('leaderboard?') === 0 || hash === 'leaderboard') {
            var self = this;
            var leaderboardBtn = document.querySelector('.tab-btn[data-tab="leaderboard"]');
            if (leaderboardBtn) leaderboardBtn.click();
            var qIdx = hash.indexOf('?');
            if (qIdx > -1) {
                var query = hash.substring(qIdx + 1);
                setTimeout(function() {
                    if (self._applyLeaderboardHash(query)) self.renderLeaderboard();
                }, 50);
            }
            return;
        }

        // Overview with category classification query: #overview?cat=...&grp=...
        if (hash.indexOf('overview?') === 0) {
            var query = hash.substring(hash.indexOf('?') + 1);
            this._applyOverviewHash(query);
            this._activateTab('overview');
            this.renderOverview();
            return;
        }

        // Tab navigation
        var tabBtn = document.querySelector('.tab-btn[data-tab="' + hash + '"]');
        if (tabBtn) {
            tabBtn.click();
        } else {
            this._activateTab('overview');
            this.renderOverview();
        }
    },

    loadData: function() {
        var self = this;
        var base = window.location.pathname.indexOf('/dashboard/') !== -1 ? '../data' : 'data';
        self._dataBase = base;
        // Initialize empty so any consumer running before lazy-load completes
        // sees an empty array (not undefined).
        self.data.scores = [];
        self.data.history = self.data.history || {};

        // First-paint critical path: models + benchmarks + sota only.
        // scores/current.json (6.2 MB) and history snapshots are deferred to
        // _ensureScores() / _ensureHistory(), triggered when a tab actually
        // needs them. This cuts the initial blocking download from ~10 MB
        // raw to ~3.3 MB.
        // All boot downloads start together: the critical trio, the background
        // files (pricing, changelog, arena) and scores/current.json. They used
        // to run as a chain (trio → pricing → changelog → arena → scores),
        // which put the score data ~4 s after navigation instead of ~2 s.
        // _ensureScores() reuses the in-flight scores request.
        this._scoresFetch = this._fetch(base + '/scores/current.json');
        var pricingFetch = this._fetch(base + '/aa_pricing.json');
        var changelogFetch = this._fetch(base + '/reports/changelog.json');
        var boardNames = ['chatbot-arena'];
        var boardFetches = boardNames.map(function(name) {
            return self._fetch(base + '/leaderboards/' + name + '.json').then(function(data) {
                if (data) self.data.leaderboards[name] = data;
            });
        });
        return Promise.all([
            this._fetch(base + '/models.json'),
            this._fetch(base + '/benchmarks.json'),
            this._fetch(base + '/sota.json')
        ]).then(function(results) {
            self.data.models = results[0] || [];
            self.data.benchmarks = results[1] || [];
            self.data.sota = results[2] || {};
            window._benchmarks = self.data.benchmarks;

            document.getElementById('model-count').textContent = self.data.models.length;
            document.getElementById('benchmark-count').textContent = self.data.benchmarks.length;
            var footerModelCount = document.getElementById('footer-model-count');
            var footerBenchCount = document.getElementById('footer-bench-count');
            if (footerModelCount) footerModelCount.textContent = self.data.models.length;
            if (footerBenchCount) footerBenchCount.textContent = self.data.benchmarks.length;

            // last-updated is derived from sota.collected_at if available,
            // otherwise from the first sota entry. scores lazy-load will
            // refresh this once the full set arrives.
            try {
                var latestFromSota = '';
                Object.keys(self.data.sota || {}).forEach(function(k) {
                    var v = self.data.sota[k];
                    if (v && v.collected_at && v.collected_at > latestFromSota) {
                        latestFromSota = v.collected_at;
                    }
                });
                if (latestFromSota) document.getElementById('last-updated').textContent = latestFromSota;
            } catch (e) { /* sota shape variant — skip */ }

            // Background fetches — these don't block first paint. aa_pricing,
            // changelog, and per-leaderboard files are read lazily by their
            // consumer widgets; we just kick the network so they're cached by
            // the time the user navigates to those tabs.
            return pricingFetch.then(function(pricing) {
                if (pricing && pricing.models) {
                    var pmap = {};
                    if (Array.isArray(pricing.models)) {
                        pricing.models.forEach(function (m) {
                            if (m && m.model_id) {
                                pmap[m.model_id] = {
                                    input: m.price_per_1m_input,
                                    output: m.price_per_1m_output,
                                    cached_input: m.price_per_1m_cached_input,
                                    tokens_per_second: m.tokens_per_second,
                                    intelligence_index: m.intelligence_index
                                };
                            }
                        });
                    } else {
                        pmap = pricing.models;
                    }
                    self.data.pricing = pmap;
                }
                return changelogFetch;
            });
        }).then(function(changelog) {
            self.data.changelog = changelog || [];
            return Promise.all(boardFetches);
        }).then(function() {
            // Fire-and-forget kick of scores fetch so the Overview widgets +
            // #model/#bench/#vendor deep-link modals have data by the time
            // they need it. Explicit SCORE_DEPENDENT-tab clicks still
            // wait on the same cached Promise (idempotent).
            self._ensureScores().catch(function() {});
        });
    },

    // Read-side accessor for the shared score index built inside
    // _ensureScores(). Returns null if scores haven't arrived yet; tabs
    // should fall back to their existing scan path in that case.
    getScoreIndex: function() { return this._scoreIndex || null; },

    // Lazy fetch of scores/current.json. Returns a cached Promise so callers
    // can `App._ensureScores().then(...)` without worrying about racing.
    // Tabs that need scores (Leaderboard / Trends / Comparison / FrontierCompare
    // / CyberCoding / Sovereign / PhysicalAI / Timeline / MedicalAI / AI4S /
    // Agent / Explorer / Resources/Changelog widgets) call this on demand.
    _ensureScores: function() {
        if (this._scoresPromise) return this._scoresPromise;
        var self = this;
        var base = this._dataBase || 'data';
        var req = this._scoresFetch || this._fetch(base + '/scores/current.json');
        this._scoresFetch = null;
        this._scoresPromise = req.then(function(scores) {
            self.data.scores = scores || [];
            // Build shared score index once per fetch. Tabs read from it via
            // App.getScoreIndex() instead of doing O(N) forEach scans over
            // self.data.scores. byBench[bid] -> score[]; byModelBench['mid|bid'] -> score.
            // Each tab activation previously did 3-5 full scans of 17K scores
            // with O(K) indexOf checks — index turns those into O(1) lookups.
            try {
                var idx = { byBench: {}, byModelBench: {}, byModel: {} };
                self.data.scores.forEach(function(s) {
                    var bid = s.benchmark_id, mid = s.model_id;
                    if (!idx.byBench[bid]) idx.byBench[bid] = [];
                    idx.byBench[bid].push(s);
                    if (!idx.byModel[mid]) idx.byModel[mid] = [];
                    idx.byModel[mid].push(s);
                    idx.byModelBench[mid + '|' + bid] = s;
                });
                self._scoreIndex = idx;
            } catch (e) { self._scoreIndex = null; }
            // Re-init modules that captured scores from loadData() (they ran
            // with [] at init time). Idempotent re-init is safe per module.
            try { if (typeof Comparison !== 'undefined') Comparison.init(self.data.models, self.data.benchmarks, self.data.scores); } catch (e) {}
            try { if (typeof CyberCoding !== 'undefined') CyberCoding.init(self.data.models, self.data.benchmarks, self.data.scores); } catch (e) {}
            try { if (typeof Sovereign !== 'undefined') Sovereign.init(self.data.models, self.data.benchmarks, self.data.scores); } catch (e) {}
            try { if (typeof PhysicalAI !== 'undefined') PhysicalAI.init(self.data.models, self.data.benchmarks, self.data.scores); } catch (e) {}
            try { if (typeof Timeline !== 'undefined') Timeline.init(self.data.models, self.data.benchmarks, self.data.scores); } catch (e) {}
            // Refresh filter dropdowns whose options are derived from scores
            // (the source-type filter in particular starts empty until scores
            // arrive). setupFilters is idempotent — it appends only.
            try { self._refreshSourceFilter(); } catch (e) {}
            // Refresh last-updated to the actual latest collected_at.
            if (self.data.scores.length > 0) {
                var latest = self.data.scores.reduce(function(max, s) {
                    return s.collected_at > max ? s.collected_at : max;
                }, '');
                var el = document.getElementById('last-updated');
                if (el && latest) el.textContent = latest;
            }
            // Re-render Overview if it's the active tab. Overview's Recent
            // Data Feed widget iterates App.data.scores to count new scores
            // per model in the last 7 days; if the initial render fired with
            // scores=[] it showed "0 models received new scores" until user
            // navigated away. Re-render only when Overview is currently
            // visible so we don't blow away in-progress tab work.
            try {
                var overviewPane = document.getElementById('tab-overview');
                if (overviewPane && !overviewPane.classList.contains('hidden')) {
                    self.renderOverview();
                }
            } catch (e) {}
            // Kick the meta sidecar in the background so source URLs + notes
            // fill in shortly after the lean scores render (non-blocking).
            try { setTimeout(function () { self._ensureScoreMeta(); }, 0); } catch (e) {}
            return self.data.scores;
        });
        return this._scoresPromise;
    },

    // Lazy fetch of scores/current_meta.json — the heavy click-time-only
    // fields (source.url ~35% + notes ~23% of the old current.json) that were
    // split out to keep the boot-critical scores load lean. The sidecar is
    // INDEX-ALIGNED with the lean scores array (meta[i] <-> scores[i], both
    // exported from the same ordered query), so we merge it back onto the
    // score objects IN PLACE — every existing consumer keeps reading
    // s.source.url / s.notes unchanged, just populated ~1s later. Cached.
    _ensureScoreMeta: function () {
        if (this._scoreMetaPromise) return this._scoreMetaPromise;
        var self = this;
        var base = this._dataBase || 'data';
        this._scoreMetaPromise = this._ensureScores().then(function (scores) {
            return self._fetch(base + '/scores/current_meta.json').then(function (meta) {
                try {
                    if (Array.isArray(meta) && meta.length === scores.length) {
                        for (var i = 0; i < scores.length; i++) {
                            var m = meta[i]; if (!m) continue;
                            var s = scores[i];
                            if (!s.source || typeof s.source !== 'object') s.source = {};
                            if (m.url != null) s.source.url = m.url;
                            if (m.citation != null) s.source.citation = m.citation;
                            if (m.notes) s.notes = m.notes;
                        }
                    }
                    self._scoreMetaLoaded = true;
                } catch (e) { /* best-effort merge */ }
                return scores;
            }).catch(function () { return scores; });  // sidecar is optional
        });
        return this._scoreMetaPromise;
    },

    // Re-populate the source-type filter dropdown once scores arrive. Called
    // by _ensureScores. Replaces existing options (other than the leading
    // "All sources" placeholder) idempotently.
    _refreshSourceFilter: function() {
        var sel = document.getElementById('filter-source');
        if (!sel) return;
        // Keep only the first <option> (placeholder) and rebuild the rest.
        while (sel.options.length > 1) sel.remove(1);
        var seen = {};
        (this.data.scores || []).forEach(function(s) {
            if (s.source && s.source.type) seen[s.source.type] = true;
        });
        Object.keys(seen).sort().forEach(function(s) {
            var opt = document.createElement('option');
            opt.value = s; opt.textContent = s;
            sel.appendChild(opt);
        });
    },

    // Lazy fetch of score history. The exporter folds every daily snapshot
    // into scores/history/compact.json (a per model×benchmark change log,
    // ~0.7 MB gzip) — the dashboard used to download all ~100 full snapshots
    // (~700 MB raw) and scan them per benchmark (Trends froze for minutes).
    // Consumers use the App.hist* helpers below; App.data.history keeps the
    // old { date: [score, ...] } shape through lazy per-date getters.
    _ensureHistory: function() {
        if (this._historyPromise) return this._historyPromise;
        var self = this;
        var base = this._dataBase || 'data';
        this._historyPromise = this._fetch(base + '/scores/history/compact.json').then(function(c) {
            self.hist = self._decodeHistory(c);
            self._defineHistoryView();
            var el = document.getElementById('history-count');
            if (el) el.textContent = self.hist.dates.length;
            // Trends rendered before history arrived — repaint only its
            // history-based sections if the tab is visible.
            var trends = document.getElementById('tab-trends');
            if (trends && !trends.classList.contains('hidden')) {
                try { self._renderTrendsHistory(); } catch (e) {}
            }
            return self.data.history;
        });
        return this._historyPromise;
    },

    _decodeHistory: function(c) {
        var h = { dates: [], counts: [], rows: [], byBench: {}, byPair: {} };
        if (!c || !c.dates) return h;
        h.dates = c.dates; h.counts = c.counts || [];
        var urls = c.s || [], units = c.u || [];
        for (var i = 0; i < (c.r || []).length; i++) {
            var r = c.r[i];
            // change entries: [date_idx, value, url_idx, unit_idx] or [date_idx, null]
            var row = { m: c.m[r[0]], b: c.b[r[1]], ch: r.slice(2), urls: urls, units: units };
            h.rows.push(row);
            (h.byBench[row.b] || (h.byBench[row.b] = [])).push(row);
            h.byPair[row.m + '|' + row.b] = row;
        }
        return h;
    },

    // Value of one history row on every snapshot date (null = no score that day).
    _histRowSeries: function(row) {
        var D = this.hist.dates.length, out = new Array(D), ch = row.ch, k = 0, cur = null;
        for (var di = 0; di < D; di++) {
            while (k < ch.length && ch[k][0] === di) { cur = ch[k][1]; k++; }
            out[di] = cur;
        }
        return out;
    },

    histDates: function() { return this.hist ? this.hist.dates : []; },
    histCounts: function() { return this.hist ? this.hist.counts : []; },
    histBenchIds: function() { return this.hist ? Object.keys(this.hist.byBench) : []; },

    // Best (max) value on a benchmark per snapshot date, or null.
    // Walk a benchmark's change events in date order. visit(di, vals) is called
    // once per date that has at least one change, after applying that date's
    // changes; vals[i] is row i's current value (null when absent). Between
    // event dates nothing changes, so per-date results can be forward-filled
    // instead of rebuilding every row's full date series.
    _histBenchEvents: function(bid, visit) {
        var rows = (this.hist && this.hist.byBench[bid]) || [];
        var ev = [];
        for (var i = 0; i < rows.length; i++) {
            for (var k = 0; k < rows[i].ch.length; k++) ev.push([rows[i].ch[k][0], i, k]);
        }
        ev.sort(function(a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; });
        var vals = new Array(rows.length).fill(null), active = new Array(rows.length).fill(null);
        for (var e = 0; e < ev.length;) {
            var di = ev[e][0];
            for (; e < ev.length && ev[e][0] === di; e++) {
                var c = rows[ev[e][1]].ch[ev[e][2]];
                vals[ev[e][1]] = c[1];
                active[ev[e][1]] = c[1] == null ? null : c;
            }
            visit(di, vals, active, rows);
        }
    },

    // Best (max) value on a benchmark per snapshot date, or null.
    histBenchMax: function(bid) {
        var memo = this._histMemo('max');
        if (memo[bid]) return memo[bid];
        var D = this.histDates().length, out = memo[bid] = new Array(D).fill(null);
        var lastDi = null, lastMax = null;
        this._histBenchEvents(bid, function(di, vals) {
            if (lastDi !== null) for (var d = lastDi; d < di; d++) out[d] = lastMax;
            var m = null;
            for (var i = 0; i < vals.length; i++) if (vals[i] != null && (m == null || vals[i] > m)) m = vals[i];
            lastDi = di; lastMax = m;
        });
        if (lastDi !== null) for (var d = lastDi; d < D; d++) out[d] = lastMax;
        return out;
    },

    // Number of (snapshot, score) rows on a benchmark summed over all dates.
    histBenchCoverage: function(bid) {
        var memo = this._histMemo('cov');
        if (memo[bid] != null) return memo[bid];
        var rows = (this.hist && this.hist.byBench[bid]) || [], n = 0, D = this.histDates().length;
        for (var i = 0; i < rows.length; i++) {
            var ch = rows[i].ch;
            for (var k = 0; k < ch.length; k++) {
                if (ch[k][1] == null) continue;
                n += (k + 1 < ch.length ? ch[k + 1][0] : D) - ch[k][0];
            }
        }
        memo[bid] = n;
        return n;
    },

    // History is immutable once loaded, so derived series are cached per kind.
    _histMemo: function(kind) {
        if (!this.hist) return {};
        this.hist._memo = this.hist._memo || {};
        return this.hist._memo[kind] || (this.hist._memo[kind] = {});
    },

    // Per date { model_id: value } on one benchmark.
    histBenchModelValues: function(bid) {
        var D = this.histDates().length, out = [];
        for (var di = 0; di < D; di++) out.push({});
        var rows = (this.hist && this.hist.byBench[bid]) || [];
        for (var i = 0; i < rows.length; i++) {
            var ser = this._histRowSeries(rows[i]);
            for (var dj = 0; dj < D; dj++) if (ser[dj] != null) out[dj][rows[i].m] = ser[dj];
        }
        return out;
    },

    // Value of one model on one benchmark per date (null when absent).
    histPairSeries: function(mid, bid) {
        var row = this.hist && this.hist.byPair[mid + '|' + bid];
        return row ? this._histRowSeries(row) : new Array(this.histDates().length).fill(null);
    },

    // Every distinct historical observation: fn(model_id, benchmark_id, value, url, date).
    histForEachObservation: function(fn) {
        if (!this.hist) return;
        var dates = this.hist.dates;
        for (var i = 0; i < this.hist.rows.length; i++) {
            var row = this.hist.rows[i];
            for (var k = 0; k < row.ch.length; k++) {
                var c = row.ch[k];
                if (c[1] == null) continue;
                fn(row.m, row.b, c[1], c[2] >= 0 ? row.urls[c[2]] : '', dates[c[0]]);
            }
        }
    },

    // SOTA handovers between consecutive snapshots: compares the per-date best
    // of each benchmark; a tie keeps the previous holder (the old snapshot scan
    // picked whichever tied row came first in DB order and logged spurious
    // handovers). Items: { date, benchmark_id, from_*, to_*, unit, isNew }.
    histSotaChanges: function() {
        var memo = this._histMemo('sota');
        if (memo.list) return memo.list.slice();
        var out = [];
        if (!this.hist) return out;
        var dates = this.hist.dates, self = this;
        Object.keys(this.hist.byBench).forEach(function(bid) {
            var prev = null;
            self._histBenchEvents(bid, function(di, vals, active, rows) {
                var best = null, bi = -1;
                for (var i = 0; i < rows.length; i++) {
                    var v = vals[i];
                    // On a tie the previous holder keeps the SOTA (a tie is not a handover).
                    if (v != null && (best === null || v > best.value || (v === best.value && prev && rows[i].m === prev.model_id))) {
                        best = { model_id: rows[i].m, value: v }; bi = i;
                    }
                }
                if (best) best.unit = rows[bi].units[active[bi][3]] || '%';
                if (di > 0 && best) {
                    if (prev && prev.model_id !== best.model_id) {
                        out.push({ date: dates[di], benchmark_id: bid, from_model: prev.model_id, from_value: prev.value,
                                   to_model: best.model_id, to_value: best.value, unit: best.unit });
                    } else if (!prev) {
                        out.push({ date: dates[di], benchmark_id: bid, from_model: null, from_value: null,
                                   to_model: best.model_id, to_value: best.value, unit: best.unit, isNew: true });
                    }
                }
                prev = best;
            });
        });
        memo.list = out;
        return out.slice();
    },

    // Full snapshot for one date, rebuilt on demand (compat for old callers).
    histSnapshot: function(di) {
        this._histSnapCache = this._histSnapCache || {};
        if (this._histSnapCache[di]) return this._histSnapCache[di];
        var out = [];
        if (this.hist) {
            for (var i = 0; i < this.hist.rows.length; i++) {
                var row = this.hist.rows[i], cur = null, k = 0;
                while (k < row.ch.length && row.ch[k][0] <= di) { cur = row.ch[k]; k++; }
                if (cur && cur[1] != null) {
                    out.push({ model_id: row.m, benchmark_id: row.b, value: cur[1], unit: row.units[cur[3]],
                               source: { url: cur[2] >= 0 ? row.urls[cur[2]] : null } });
                }
            }
        }
        this._histSnapCache[di] = out;
        return out;
    },

    _defineHistoryView: function() {
        var self = this, view = {};
        this.hist.dates.forEach(function(d, di) {
            Object.defineProperty(view, d, { enumerable: true, get: function() { return self.histSnapshot(di); } });
        });
        this.data.history = view;
    },

    _fetch: function(url) {
        // Data JSON carries the same build tag as app.js so a deploy invalidates
        // browser-cached data immediately (GitHub Pages serves max-age=600;
        // without this, new models stayed invisible for ~10 min after deploy).
        return fetch(this.dataUrl(url)).then(function(resp) {
            if (!resp.ok) return null;
            return resp.json();
        }).catch(function() { return null; });
    },

    // Tab → required JS modules. Each entry lists the <script src> paths
    // that need to load before the tab can render. Cache-bust query strings
    // are appended by the deploy pipeline (peaceiris commit SHA rewrite), so
    // we list only the bare path here.
    _TAB_MODULES: {
        comparison:        ['js/comparison.js'],
        'frontier-compare':['js/frontier-compare.js'],
        'cyber-coding':    ['js/cyber-coding.js'],
        sovereign:         ['js/sovereign.js', 'js/sovereign-charts.js'],
        'physical-ai':     ['js/physical-ai.js', 'js/physical-ai-charts.js', 'js/physical-ai-edge-llm.js'],
        'medical-ai':      ['js/medical-ai.js', 'js/medical-ai-charts.js'],
        ai4s:              ['js/ai4s.js', 'js/ai4s-charts.js'],
        agent:             ['js/agent.js', 'js/agent-charts.js'],
        'image-gen':       ['js/image-gen.js'],
        // Video Gen reuses ImageGen._makeBoardCard, so image-gen.js MUST load
        // too — otherwise opening Video Gen without first visiting Image Gen
        // leaves window.ImageGen undefined and VideoGen.render() early-returns
        // to a blank pane.
        'video-gen':       ['js/image-gen.js', 'js/video-gen.js'],
        guardrail:         ['js/guardrail.js'],
        'system-one':      ['js/system-one.js'],
        bots:              ['js/bots.js'],
        harness:           ['js/harness.js'],
        timeline:          ['js/frontier-compare.js', 'js/timeline.js'],
        price:             ['js/frontier-compare.js', 'js/timeline.js', 'js/price.js', 'js/price3d.js', 'js/price3d-sky.js']
    },

    // Per-tab init runner — called once the module's scripts are loaded
    // and (optionally) scores are present. Tabs whose module just exposes
    // a render() (e.g. FrontierCompare) don't need an init entry; they
    // simply read App.data.* at render time.
    _TAB_INIT: {
        comparison:    function(self) { Comparison.init(self.data.models, self.data.benchmarks, self.data.scores); },
        'cyber-coding':function(self) { CyberCoding.init(self.data.models, self.data.benchmarks, self.data.scores); },
        sovereign:     function(self) { if (typeof Sovereign !== 'undefined') Sovereign.init(self.data.models, self.data.benchmarks, self.data.scores); },
        'physical-ai': function(self) { if (typeof PhysicalAI !== 'undefined') PhysicalAI.init(self.data.models, self.data.benchmarks, self.data.scores); },
        'medical-ai':  function(self) { if (typeof MedicalAI !== 'undefined' && MedicalAI.init) MedicalAI.init(self.data.models, self.data.benchmarks, self.data.scores); },
        ai4s:          function(self) { if (typeof AI4S !== 'undefined') AI4S.init(self.data.models); },
        agent:         function(self) { if (typeof Agent !== 'undefined' && Agent.init) Agent.init(self.data.models, self.data.benchmarks, self.data.scores); },
        'image-gen':   function(self) { if (typeof ImageGen !== 'undefined' && ImageGen.init) ImageGen.init(self.data.models, self.data.benchmarks, self.data.scores); },
        'video-gen':   function(self) { if (typeof VideoGen !== 'undefined' && VideoGen.init) VideoGen.init(self.data.models, self.data.benchmarks, self.data.scores); },
        timeline:      function(self) { if (typeof Timeline !== 'undefined') Timeline.init(self.data.models, self.data.benchmarks, self.data.scores); },
        price:         function(self) {
            if (typeof Price !== 'undefined' && Price.init) Price.init(self.data.models, self.data.benchmarks, self.data.scores);
            if (typeof Price3D !== 'undefined' && Price3D.init) Price3D.init();
        }
    },

    _scriptCache: {}, // src -> Promise<void>

    // Read the cache-busting build tag from app.js's own <script> tag.
    // The deploy workflow rewrites `?v=YYYYMMDDx` → `?v=<SHA-first-8>`, so
    // we mirror that on dynamically-injected lazy modules to stay in sync.
    // Append the build tag to a data JSON URL (see _fetch). Shared by modules
    // that call fetch() directly.
    dataUrl: function(url) {
        var tag = this._getBuildTag();
        return (tag && /\.json$/.test(url)) ? url + '?v=' + encodeURIComponent(tag) : url;
    },

    _getBuildTag: function() {
        if (this._buildTag !== undefined) return this._buildTag;
        this._buildTag = '';
        var scripts = document.getElementsByTagName('script');
        for (var i = 0; i < scripts.length; i++) {
            var s = scripts[i].src || '';
            if (s.indexOf('js/app.js') >= 0) {
                var m = s.match(/[?&]v=([^&]+)/);
                if (m) { this._buildTag = m[1]; break; }
            }
        }
        return this._buildTag;
    },

    // Inject a <script src> and resolve when it has loaded (or fail-resolve
    // so a single 404 doesn't deadlock subsequent tabs). Memoized.
    _loadScript: function(src) {
        if (this._scriptCache[src]) return this._scriptCache[src];
        var tag = this._getBuildTag();
        var full = tag ? (src + '?v=' + tag) : src;
        this._scriptCache[src] = new Promise(function(resolve) {
            var el = document.createElement('script');
            el.src = full;
            el.async = false;
            el.onload = function() { resolve(); };
            el.onerror = function() { console.warn('Failed to load', full); resolve(); };
            document.head.appendChild(el);
        });
        return this._scriptCache[src];
    },

    // Ensure the module(s) for `tabId` are loaded + initialized. Returns a
    // Promise resolved when the tab can be rendered. Called from the tab
    // activate handler before _renderTab. No-op for tabs without lazy modules.
    _ensureTabModule: function(tabId) {
        var srcs = this._TAB_MODULES[tabId];
        if (!srcs || srcs.length === 0) return Promise.resolve();
        var self = this;
        return Promise.all(srcs.map(function(s) { return self._loadScript(s); }))
            .then(function() { self._initTab(tabId); });
    },

    // Run a tab module's init once per data set. It used to run twice on every
    // tab click (module promise + scores promise), rebuilding module caches.
    _initTab: function(tabId) {
        var initFn = this._TAB_INIT[tabId];
        if (!initFn) return;
        this._tabInitWith = this._tabInitWith || {};
        var key = this.data.scores;
        var done = this._tabInitWith[tabId];
        if (done && done.scores === key && done.len === (key ? key.length : 0) && done.models === this.data.models) return;
        try { initFn(this); } catch (e) { console.warn('init error for', tabId, e); }
        this._tabInitWith[tabId] = { scores: key, len: key ? key.length : 0, models: this.data.models };
    },

    // Single dispatch table for tab render — used both from the click
    // handler (immediate render with possibly empty scores) and from
    // _ensureScores().then (re-render with full data).
    _renderTab: function(tabId) {
        var self = this;
        if (tabId === 'overview') self.renderOverview();
        else if (tabId === 'trends') self.renderTrends();
        else if (tabId === 'leaderboard') self.renderLeaderboard();
        else if (tabId === 'comparison' && typeof Comparison !== 'undefined') Comparison.render();
        else if (tabId === 'frontier-compare' && typeof FrontierCompare !== 'undefined') {
            var fc = document.getElementById('fc-category');
            FrontierCompare.render(fc ? fc.value : '');
        }
        else if (tabId === 'cyber-coding' && typeof CyberCoding !== 'undefined') CyberCoding.render();
        else if (tabId === 'sovereign' && typeof Sovereign !== 'undefined') Sovereign.render();
        else if (tabId === 'physical-ai' && typeof PhysicalAI !== 'undefined') PhysicalAI.render();
        else if (tabId === 'medical-ai' && typeof MedicalAI !== 'undefined') MedicalAI.render();
        else if (tabId === 'ai4s' && typeof AI4S !== 'undefined') AI4S.render();
        else if (tabId === 'agent' && typeof Agent !== 'undefined') Agent.render();
        else if (tabId === 'image-gen' && typeof ImageGen !== 'undefined') ImageGen.render();
        else if (tabId === 'video-gen' && typeof VideoGen !== 'undefined') VideoGen.render();
        else if (tabId === 'guardrail' && typeof Guardrail !== 'undefined') Guardrail.render();
        else if (tabId === 'system-one' && typeof SystemOne !== 'undefined') SystemOne.render();
        else if (tabId === 'bots' && typeof Bots !== 'undefined') Bots.render();
        else if (tabId === 'harness' && typeof Harness !== 'undefined') Harness.render();
        else if (tabId === 'timeline' && typeof Timeline !== 'undefined') Timeline.render();
        else if (tabId === 'price' && typeof Price !== 'undefined') Price.render();
        else if (tabId === 'resources') self.renderResources();
        else if (tabId === 'changelog') self.renderChangelog();
        else if (tabId === 'graphrag' && typeof GraphRAG !== 'undefined') GraphRAG.render();
        if (typeof Charts !== 'undefined' && Charts.resizeAll) {
            var pane = document.getElementById('tab-' + tabId);
            Charts.resizeAll(pane);
            requestAnimationFrame(function() { Charts.resizeAll(pane); });
        }
    },

    setupTabs: function() {
        var self = this;
        var tabBtns = Array.prototype.slice.call(document.querySelectorAll('.tab-btn'));

        function activate(btn, focusBtn) {
            tabBtns.forEach(function(b) {
                b.classList.remove('active');
                b.setAttribute('aria-selected', 'false');
                b.setAttribute('tabindex', '-1');
            });
            document.querySelectorAll('.tab-content').forEach(function(c) { c.classList.add('hidden'); });
            btn.classList.add('active');
            btn.setAttribute('aria-selected', 'true');
            btn.setAttribute('tabindex', '0');
            var tab = document.getElementById('tab-' + btn.dataset.tab);
            if (tab) tab.classList.remove('hidden');
            history.replaceState(null, '', '#' + btn.dataset.tab);
            if (focusBtn) btn.focus();

            // Defer renders to next animation frame so the tab's display:block
            // is reflected in the layout before ECharts measures dimensions.
            // Without this, charts in newly-shown tabs init with 0x0 size.
            // Use double-RAF: outer waits for display:block to flush, inner
            // waits for grid layout to compute final widths. Charts then init
            // with correct dimensions on first try.
            requestAnimationFrame(function() {
                requestAnimationFrame(function() {
                    var tabId = btn.dataset.tab;
                    var SCORE_DEPENDENT = {
                        leaderboard:1, comparison:1, 'frontier-compare':1,
                        'cyber-coding':1, sovereign:1, 'physical-ai':1,
                        'medical-ai':1, ai4s:1, agent:1, 'image-gen':1,
                        'video-gen':1, guardrail:1, 'system-one':1, bots:1, harness:1, timeline:1, trends:1, price:1,
                        // Explorer.compare() reads App.data.scores directly at
                        // compare-button click time. Without this entry the
                        // click handler runs against an empty scores array and
                        // the comparison table + radar chart render blank.
                        explorer:1
                    };

                    // Cold-load placeholder: show a "loading…" hint inside the
                    // tab pane until scores+module both resolve. Without this,
                    // first-click of a SCORE_DEPENDENT tab paints a blank white
                    // area for 6-12 seconds while current.json (6.4 MB raw)
                    // downloads and parses — looks like the site is broken.
                    function showTabLoading(tid) {
                        var pane = document.getElementById('tab-' + tid);
                        if (!pane) return;
                        if (pane.dataset._loadingShown === '1') return;
                        // Only inject the loader when the pane appears empty.
                        if (pane.children.length > 0) {
                            var rendered = false;
                            for (var i = 0; i < pane.children.length; i++) {
                                if (pane.children[i].offsetHeight > 40) { rendered = true; break; }
                            }
                            if (rendered) return;
                        }
                        pane.dataset._loadingShown = '1';
                        var spinner = document.createElement('div');
                        spinner.className = 'tab-cold-loader';
                        spinner.setAttribute('role', 'status');
                        spinner.setAttribute('aria-live', 'polite');
                        spinner.style.cssText = 'display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px;padding:80px 20px;color:#9ca3af;font-size:13px;';
                        var dot = document.createElement('div');
                        dot.style.cssText = 'width:32px;height:32px;border:3px solid #1f2937;border-top-color:#3b82f6;border-radius:50%;animation:tabSpin 0.8s linear infinite;';
                        spinner.appendChild(dot);
                        var label = document.createElement('div');
                        label.textContent = 'Loading benchmark data…';
                        spinner.appendChild(label);
                        // Inject keyframes once
                        if (!document.getElementById('tab-cold-loader-style')) {
                            var st = document.createElement('style');
                            st.id = 'tab-cold-loader-style';
                            st.textContent = '@keyframes tabSpin{to{transform:rotate(360deg)}}';
                            document.head.appendChild(st);
                        }
                        pane.appendChild(spinner);
                    }
                    function clearTabLoading(tid) {
                        var pane = document.getElementById('tab-' + tid);
                        if (!pane) return;
                        var loader = pane.querySelector('.tab-cold-loader');
                        if (loader) loader.remove();
                        delete pane.dataset._loadingShown;
                    }

                    // Load the tab's JS module(s) first (no-op for tabs
                    // without lazy modules), then render. Module load + score
                    // fetch run in parallel.
                    var modPromise = self._ensureTabModule(tabId);
                    if (SCORE_DEPENDENT[tabId]) {
                        // Show loader only when scores haven't arrived yet.
                        // Cached cases (return visit) skip the spinner.
                        if (!self.data.scores || self.data.scores.length === 0) {
                            showTabLoading(tabId);
                        }
                        Promise.all([modPromise, self._ensureScores()]).then(function() {
                            clearTabLoading(tabId);
                            self._initTab(tabId);
                            self._renderTab(tabId);
                        });
                    } else if (self._TAB_MODULES[tabId]) {
                        modPromise.then(function() { self._renderTab(tabId); });
                    }
                    if (tabId === 'trends') {
                        self._ensureHistory();
                    }
                    // Best-effort immediate render — for non-lazy tabs (overview,
                    // graphrag, resources, changelog, explorer) this paints right
                    // away. Lazy tabs will paint via the Promise.then above.
                    if (!self._TAB_MODULES[tabId]) self._renderTab(tabId);
                });
            });
        }

        tabBtns.forEach(function(btn, i) {
            btn.addEventListener('click', function() { activate(btn, false); });
            btn.addEventListener('keydown', function(e) {
                var next = null;
                if (e.key === 'ArrowRight')     next = tabBtns[(i + 1) % tabBtns.length];
                else if (e.key === 'ArrowLeft') next = tabBtns[(i - 1 + tabBtns.length) % tabBtns.length];
                else if (e.key === 'Home')      next = tabBtns[0];
                else if (e.key === 'End')       next = tabBtns[tabBtns.length - 1];
                if (next) {
                    e.preventDefault();
                    activate(next, true);
                }
            });
        });

        // Expose activator so other modules can programmatically switch tabs.
        // Used by GraphRAG.runQuery() (global search) and could be used by
        // command-palette _activate fallbacks.
        this._activateTabFn = function(tabId) {
            var btn = document.getElementById('tabbtn-' + tabId);
            if (btn) activate(btn, false);
        };
    },

    // Public — programmatically switch to a tab. Safe to call any time
    // after setupTabs() has run. If the tab isn't registered yet, no-op.
    setTab: function(tabId) {
        if (this._activateTabFn) this._activateTabFn(tabId);
    },

    _LEADERBOARD_FILTER_IDS: ['filter-category', 'filter-type', 'filter-source', 'filter-benchmark', 'filter-search'],
    _LEADERBOARD_HASH_KEYS: { 'filter-category': 'cat', 'filter-type': 'type', 'filter-source': 'src', 'filter-benchmark': 'bench', 'filter-search': 'q' },

    // Build "#leaderboard?cat=...&q=..." from current filter state. Empty fields
    // are dropped so default state is just "#leaderboard". The bare tab still
    // works (existing tab-click handler keeps using location.hash directly).
    _syncLeaderboardHash: function() {
        var self = this;
        var params = [];
        self._LEADERBOARD_FILTER_IDS.forEach(function(id) {
            var el = document.getElementById(id);
            if (!el || !el.value) return;
            params.push(self._LEADERBOARD_HASH_KEYS[id] + '=' + encodeURIComponent(el.value));
        });
        var hash = '#leaderboard' + (params.length ? '?' + params.join('&') : '');
        if (window.location.hash !== hash) {
            history.replaceState(null, '', hash);
        }
    },

    // Reverse mapping: read query params from hash and push values into the
    // 5 filter inputs without firing input/change handlers (we'll re-render
    // once at the end). Returns true if any value was applied.
    _applyLeaderboardHash: function(query) {
        if (!query) return false;
        var keyToId = {};
        Object.keys(this._LEADERBOARD_HASH_KEYS).forEach(function(id) {
            keyToId[App._LEADERBOARD_HASH_KEYS[id]] = id;
        });
        var pairs = query.split('&');
        var applied = false;
        pairs.forEach(function(p) {
            var idx = p.indexOf('=');
            if (idx < 0) return;
            var key = p.substring(0, idx);
            var val = decodeURIComponent(p.substring(idx + 1));
            var id = keyToId[key];
            if (!id) return;
            var el = document.getElementById(id);
            if (el) {
                el.value = val;
                applied = true;
            }
        });
        return applied;
    },

    setupFilters: function() {
        var self = this;
        var categories = {};
        this.data.benchmarks.forEach(function(b) { categories[b.category] = true; });
        var catSelect = document.getElementById('filter-category');
        Object.keys(categories).forEach(function(c) {
            var opt = document.createElement('option');
            opt.value = c;
            opt.textContent = c;
            catSelect.appendChild(opt);
        });

        var sources = {};
        this.data.scores.forEach(function(s) {
            if (s.source && s.source.type) sources[s.source.type] = true;
        });
        var srcSelect = document.getElementById('filter-source');
        Object.keys(sources).forEach(function(s) {
            var opt = document.createElement('option');
            opt.value = s;
            opt.textContent = s;
            srcSelect.appendChild(opt);
        });

        // Benchmark filter dropdown for leaderboard
        var benchFilter = document.getElementById('filter-benchmark');
        if (benchFilter) {
            var sortedBench = this.data.benchmarks.slice().sort(function(a, b) { return a.name.localeCompare(b.name); });
            sortedBench.forEach(function(b) {
                var opt = document.createElement('option');
                opt.value = b.id;
                opt.textContent = b.name;
                benchFilter.appendChild(opt);
            });
        }

        var trendBench = document.getElementById('trend-benchmark');
        // Sort benchmarks by score-coverage so the most-covered ones surface
        // first in the dropdown. This is also how we pick the default.
        var benchCoverage = {};
        (this.data.scores || []).forEach(function(s) {
            benchCoverage[s.benchmark_id] = (benchCoverage[s.benchmark_id] || 0) + 1;
        });
        var benchesSorted = this.data.benchmarks.slice().sort(function(a, b) {
            return (benchCoverage[b.id] || 0) - (benchCoverage[a.id] || 0);
        });
        benchesSorted.forEach(function(b) {
            var opt = document.createElement('option');
            opt.value = b.id;
            opt.textContent = b.name;
            trendBench.appendChild(opt);
        });
        // Default-select the most-covered benchmark so Model Rankings,
        // Category Radar, and Cross-Benchmark Heatmap render on first view
        // instead of showing the "Choose a benchmark above" placeholder.
        if (benchesSorted.length > 0 && !trendBench.value) {
            trendBench.value = benchesSorted[0].id;
        }

        ['filter-category', 'filter-type', 'filter-source', 'filter-benchmark', 'filter-search'].forEach(function(id) {
            var el = document.getElementById(id);
            if (el) {
                el.addEventListener('change', function() {
                    self._syncLeaderboardHash();
                    self.renderLeaderboard();
                });
                el.addEventListener('input', function() {
                    self._syncLeaderboardHash();
                    self.renderLeaderboard();
                });
            }
        });

        // Trends tab filters
        var trendBenchSel = document.getElementById('trend-benchmark');
        var trendPeriod = document.getElementById('trend-period');
        if (trendBenchSel) {
            trendBenchSel.addEventListener('change', function() { self.renderTrends(); });
        }
        if (trendPeriod) {
            trendPeriod.addEventListener('change', function() { self.renderTrends(); });
        }
    },

    _compareCount: 2,
    _COMPARE_MIN: 2,
    _COMPARE_MAX: 10,

    _renderCompareSelectors: function() {
        var self = this;
        var list = document.getElementById('compare-model-list');
        if (!list) return;
        // Capture current values to preserve them across re-render
        var existing = {};
        list.querySelectorAll('select').forEach(function(s) {
            existing[s.id] = s.value;
        });
        list.textContent = '';

        for (var i = 0; i < self._compareCount; i++) {
            (function(idx) {
                var wrap = document.createElement('div');
                wrap.className = 'flex flex-col';

                var labelRow = document.createElement('div');
                labelRow.className = 'flex items-center gap-1 mb-1';
                var label = document.createElement('label');
                label.className = 'block text-xs text-gray-400';
                label.textContent = 'Model ' + (idx + 1);
                labelRow.appendChild(label);
                if (self._compareCount > self._COMPARE_MIN) {
                    var rm = document.createElement('button');
                    rm.type = 'button';
                    rm.textContent = '×';
                    rm.title = '이 모델 제거';
                    rm.className = 'text-gray-500 hover:text-red-400 text-xs leading-none px-1';
                    rm.addEventListener('click', function() {
                        // Collect remaining values, then drop this slot.
                        var values = [];
                        for (var j = 0; j < self._compareCount; j++) {
                            if (j === idx) continue;
                            var s = document.getElementById('compare-model-' + j);
                            values.push(s ? s.value : '');
                        }
                        self._compareCount--;
                        self._renderCompareSelectors();
                        values.forEach(function(v, k) {
                            var s = document.getElementById('compare-model-' + k);
                            if (s) s.value = v;
                        });
                    });
                    labelRow.appendChild(rm);
                }
                wrap.appendChild(labelRow);

                var search = document.createElement('input');
                search.type = 'search';
                search.id = 'compare-search-' + idx;
                search.placeholder = '검색 (모델/벤더)';
                search.autocomplete = 'off';
                search.className = 'bg-gray-800 border border-gray-700 rounded px-2 py-1 w-56 text-xs mb-1';
                wrap.appendChild(search);

                var sel = document.createElement('select');
                sel.id = 'compare-model-' + idx;
                sel.className = 'bg-gray-800 border border-gray-700 rounded px-3 py-2 w-56 text-sm';
                var blank = document.createElement('option');
                blank.value = '';
                blank.textContent = idx < 2 ? 'Select Model ' + (idx + 1) : '— none —';
                sel.appendChild(blank);
                self.data.models.forEach(function(m) {
                    var opt = document.createElement('option');
                    opt.value = m.id;
                    opt.textContent = m.name + ' (' + m.vendor + ')';
                    sel.appendChild(opt);
                });
                if (existing['compare-model-' + idx]) sel.value = existing['compare-model-' + idx];
                wrap.appendChild(sel);

                // Filter <option>s as the user types. Matches model name, vendor, id.
                // Hides via display:none + disabled (so keyboard nav skips them).
                // If the current value is filtered out, blank the select.
                search.addEventListener('input', function() {
                    var q = (search.value || '').trim().toLowerCase();
                    var visibleCount = 0;
                    var currentValid = false;
                    sel.querySelectorAll('option').forEach(function(opt) {
                        if (!opt.value) {
                            opt.hidden = false;
                            opt.disabled = false;
                            return;
                        }
                        var text = (opt.textContent + ' ' + opt.value).toLowerCase();
                        var hit = !q || text.indexOf(q) >= 0;
                        opt.hidden = !hit;
                        opt.disabled = !hit;
                        if (hit) {
                            visibleCount++;
                            if (opt.value === sel.value) currentValid = true;
                        }
                    });
                    if (sel.value && !currentValid) sel.value = '';
                    sel.title = visibleCount + ' match';
                });

                list.appendChild(wrap);
            })(i);
        }

        var addBtn = document.getElementById('compare-add-btn');
        if (addBtn) {
            addBtn.disabled = self._compareCount >= self._COMPARE_MAX;
            addBtn.classList.toggle('opacity-50', addBtn.disabled);
            addBtn.classList.toggle('cursor-not-allowed', addBtn.disabled);
        }
        var hint = document.getElementById('compare-count-hint');
        if (hint) hint.textContent = self._compareCount + ' / ' + self._COMPARE_MAX + ' 모델';
    },

    setupExplorer: function() {
        var self = this;
        self._renderCompareSelectors();

        var addBtn = document.getElementById('compare-add-btn');
        if (addBtn) {
            addBtn.addEventListener('click', function() {
                if (self._compareCount >= self._COMPARE_MAX) return;
                self._compareCount++;
                self._renderCompareSelectors();
            });
        }

        var btn = document.getElementById('compare-btn');
        if (btn) {
            btn.addEventListener('click', function() {
                var modelIds = [];
                for (var i = 0; i < self._compareCount; i++) {
                    var sel = document.getElementById('compare-model-' + i);
                    if (sel && sel.value) modelIds.push(sel.value);
                }
                if (modelIds.length < 2) return;

                self._lastCompare = { modelIds: modelIds, rows: Explorer.compare(modelIds, self.data.scores, self.data.benchmarks) };
                self._updateExplorerHash();
                self._renderCompareTable();
                Explorer.renderRadar('explorer-radar', modelIds, self.data.models, self.data.scores, self.data.benchmarks);
            });
        }

        // "공동 비교 사례" filter: re-render the side-by-side table from the
        // cached result (no recompute) when toggled, and reflect the new state
        // in the URL so every comparison condition is shareable/bookmarkable.
        var sharedCb = document.getElementById('compare-shared-only');
        if (sharedCb) {
            sharedCb.addEventListener('change', function() {
                if (!self._lastCompare) return;
                self._renderCompareTable();
                self._updateExplorerHash();
            });
        }
    },

    // Build the Explorer deep-link hash from the current models + filter state.
    _explorerHash: function(modelIds, sharedOnly) {
        return '#explore/' + modelIds.join(',') + (sharedOnly ? '?shared=1' : '');
    },

    // Sync the URL to the current comparison (models + shared-only checkbox)
    // via replaceState — this does NOT fire hashchange, so no re-navigation.
    _updateExplorerHash: function() {
        if (!this._lastCompare) return;
        var cb = document.getElementById('compare-shared-only');
        var hash = this._explorerHash(this._lastCompare.modelIds, !!(cb && cb.checked));
        if (window.location.hash !== hash) history.replaceState(null, '', hash);
    },

    _renderCompareTable: function() {
        var self = this;
        if (!self._lastCompare) return;
        var cb = document.getElementById('compare-shared-only');
        Explorer.renderComparison(
            'comparison-result',
            self._lastCompare.modelIds,
            self.data.models,
            self._lastCompare.rows,
            { sharedOnly: !!(cb && cb.checked) }
        );
    },

    renderOverview: function() {
        var self = this;
        try { self._renderSOTATable(); } catch(e) { console.warn('SOTA table error:', e); }
        try { self._renderLeaderboardCards(); } catch(e) { console.warn('Leaderboard cards error:', e); }
        try { self._renderRecentChanges(); } catch(e) { console.warn('Recent changes error:', e); }
        try { self._renderRecentDataFeed(); } catch(e) { console.warn('Recent data feed error:', e); }
        // Keep the URL in sync with the active category classification so it is
        // always shareable (replaceState — does not trigger hashchange).
        try { self._syncOverviewHash(); } catch(e) {}
    },

    _sotaCategoryFilter: null,
    _sotaCategoryGroup: 'top',   // 'top' | 'all' | 'A-D' | 'E-H' | 'I-L' | 'M-P' | 'Q-T' | 'U-Z' | '#'

    // Build "#overview?cat=...&grp=..." from the current SOTA category selection so
    // the classification is shareable/bookmarkable. Defaults (no category, 'top'
    // group) collapse back to a bare "#overview". Mirrors _syncLeaderboardHash.
    _syncOverviewHash: function() {
        var pane = document.getElementById('tab-overview');
        if (!pane || pane.classList.contains('hidden')) return; // only when Overview is active
        var params = [];
        if (this._sotaCategoryFilter) params.push('cat=' + encodeURIComponent(this._sotaCategoryFilter));
        if (this._sotaCategoryGroup && this._sotaCategoryGroup !== 'top') {
            params.push('grp=' + encodeURIComponent(this._sotaCategoryGroup));
        }
        var hash = '#overview' + (params.length ? '?' + params.join('&') : '');
        if (window.location.hash !== hash) history.replaceState(null, '', hash);
    },

    // Read cat/grp from a "#overview?..." query and push them into the SOTA
    // category state (without rendering — caller renders once). Returns true if
    // any value was applied.
    _applyOverviewHash: function(query) {
        if (!query) return false;
        var applied = false;
        query.split('&').forEach(function(p) {
            var idx = p.indexOf('=');
            if (idx < 0) return;
            var key = p.substring(0, idx);
            var val = decodeURIComponent(p.substring(idx + 1));
            if (key === 'cat') { App._sotaCategoryFilter = val; applied = true; }
            else if (key === 'grp') { App._sotaCategoryGroup = val; applied = true; }
        });
        return applied;
    },

    _renderSOTACategoryFilter: function() {
        var self = this;
        var filterEl = document.getElementById('sota-category-filter');
        if (!filterEl) return;
        filterEl.textContent = '';

        // Count SOTAs per category.
        var cats = {};
        Object.keys(this.data.sota).forEach(function(bid) {
            var b = self.getBenchmarkMap()[bid];
            var cat = b ? b.category : 'other';
            cats[cat] = (cats[cat] || 0) + 1;
        });
        var allNames = Object.keys(cats);

        // Group definitions. Each group's letters are inclusive of both ends.
        var GROUPS = [
            { id: 'top', label: 'Top 10', test: null },
            { id: 'all', label: 'All',    test: function() { return true; } },
            { id: 'A-D', label: 'A–D', test: function(c) { var f = c[0].toUpperCase(); return f >= 'A' && f <= 'D'; } },
            { id: 'E-H', label: 'E–H', test: function(c) { var f = c[0].toUpperCase(); return f >= 'E' && f <= 'H'; } },
            { id: 'I-L', label: 'I–L', test: function(c) { var f = c[0].toUpperCase(); return f >= 'I' && f <= 'L'; } },
            { id: 'M-P', label: 'M–P', test: function(c) { var f = c[0].toUpperCase(); return f >= 'M' && f <= 'P'; } },
            { id: 'Q-T', label: 'Q–T', test: function(c) { var f = c[0].toUpperCase(); return f >= 'Q' && f <= 'T'; } },
            { id: 'U-Z', label: 'U–Z', test: function(c) { var f = c[0].toUpperCase(); return f >= 'U' && f <= 'Z'; } },
            { id: '#',   label: '#',   test: function(c) { return !/^[a-z]/i.test(c); } }
        ];
        // Pre-count each group so empty ones can be hidden / shown as faded.
        var groupCounts = {};
        GROUPS.forEach(function(g) {
            if (g.id === 'top') groupCounts[g.id] = Math.min(10, allNames.length);
            else if (g.id === 'all') groupCounts[g.id] = allNames.length;
            else groupCounts[g.id] = allNames.filter(g.test).length;
        });

        // Row 1: group picker.
        var groupRow = document.createElement('div');
        groupRow.className = 'flex flex-wrap gap-1.5 mb-2';
        GROUPS.forEach(function(g) {
            if (groupCounts[g.id] === 0) return;
            var btn = document.createElement('button');
            var active = (self._sotaCategoryGroup === g.id);
            btn.className = 'text-[11px] px-2 py-0.5 rounded border transition ' + (active
                ? 'bg-gray-200 border-gray-200 text-gray-900 font-semibold'
                : 'bg-gray-900 border-gray-700 text-gray-400 hover:border-gray-500');
            btn.textContent = g.label + ' (' + groupCounts[g.id] + ')';
            btn.title = 'Show ' + g.label + ' categories';
            btn.onclick = function() {
                self._sotaCategoryGroup = g.id;
                self._renderSOTACategoryFilter();
                self._syncOverviewHash();
            };
            groupRow.appendChild(btn);
        });
        filterEl.appendChild(groupRow);

        // Row 2: pills for the active group only.
        var pillRow = document.createElement('div');
        pillRow.className = 'flex flex-wrap gap-2';
        function mkPill(label, key, count) {
            var btn = document.createElement('button');
            var isActive = (self._sotaCategoryFilter === key) || (key === null && self._sotaCategoryFilter === null);
            btn.className = 'text-xs px-2.5 py-1 rounded-full border transition ' +
                (isActive
                    ? 'bg-blue-500 border-blue-500 text-white'
                    : 'bg-gray-800 border-gray-700 text-gray-300 hover:border-gray-500');
            btn.textContent = label + (count !== undefined ? ' · ' + count : '');
            btn.onclick = function() {
                self._sotaCategoryFilter = key;
                self._renderSOTACategoryFilter();
                self._renderSOTATable();
                self._syncOverviewHash();
            };
            return btn;
        }
        var total = Object.keys(this.data.sota).length;
        pillRow.appendChild(mkPill('All', null, total));
        var visible;
        var grp = GROUPS.find(function(g) { return g.id === self._sotaCategoryGroup; }) || GROUPS[0];
        if (grp.id === 'top') {
            visible = allNames.slice().sort(function(a, b) { return cats[b] - cats[a]; }).slice(0, 10);
        } else {
            visible = allNames.filter(grp.test).sort();
        }
        visible.forEach(function(cat) { pillRow.appendChild(mkPill(cat, cat, cats[cat])); });
        filterEl.appendChild(pillRow);
    },

    _renderSOTATable: function() {
        var container = document.getElementById('sota-table-container');
        container.textContent = '';
        this._renderSOTACategoryFilter();
        var table = document.createElement('table');
        table.className = 'sota-table';

        var thead = document.createElement('thead');
        var headerRow = document.createElement('tr');
        ['Benchmark', 'Category', 'SOTA Model', 'Score'].forEach(function(text) {
            var th = document.createElement('th');
            th.textContent = text;
            headerRow.appendChild(th);
        });
        thead.appendChild(headerRow);
        table.appendChild(thead);

        var tbody = document.createElement('tbody');
        var self = this;
        var filter = this._sotaCategoryFilter;
        var benchById = this.getBenchmarkMap();
        var entries = Object.keys(this.data.sota).sort().filter(function(benchId) {
            if (filter === null) return true;
            var b = benchById[benchId];
            return (b ? b.category : 'other') === filter;
        });
        // ~12k benchmarks: painting every row at once put ~100k nodes in the
        // Overview (≈1 s render and slower tab switches). Show the first rows,
        // then append the rest in frame-sized chunks on request.
        var FIRST = 500, CHUNK = 1000;
        function addRow(benchId) {
            var info = self.data.sota[benchId];
            var bench = benchById[benchId];
            var tr = document.createElement('tr');

            var tdName = document.createElement('td');
            var strong = document.createElement('strong');
            strong.textContent = bench ? bench.name : benchId;
            strong.className = 'cursor-pointer hover:text-blue-400 transition';
            strong.onclick = (function(bid) { return function() { Modal.showBenchmark(bid); }; })(benchId);
            tdName.appendChild(strong);
            // BMT badge — shown if benchmark is mapped to BMT registry
            if (typeof Modal !== 'undefined' && Modal._bmtData && Modal._bmtData[benchId]) {
                var bmtB = document.createElement('span');
                bmtB.className = 'inline-block ml-1 px-1.5 rounded align-middle';
                bmtB.style.cssText = 'font-size:10px;font-weight:700;background:#064e3b;color:#6ee7b7;border:1px solid #047857;letter-spacing:0.5px;cursor:help';
                bmtB.title = 'BMT registry: ' + (Modal._bmtData[benchId].bmt_title || '');
                bmtB.textContent = 'BMT';
                tdName.appendChild(document.createTextNode(' '));
                tdName.appendChild(bmtB);
            }
            tr.appendChild(tdName);

            var tdCat = document.createElement('td');
            var badge = document.createElement('span');
            badge.className = 'badge';
            badge.textContent = bench ? bench.category : '\u2014';
            tdCat.appendChild(badge);
            tr.appendChild(tdCat);

            var tdModel = document.createElement('td');
            var modelLink = document.createElement('span');
            modelLink.textContent = info.model_id.split('/').pop();
            modelLink.className = 'cursor-pointer hover:text-blue-400 transition';
            modelLink.onclick = (function(mid) { return function() { Modal.showModel(mid); }; })(info.model_id);
            tdModel.appendChild(modelLink);
            tr.appendChild(tdModel);

            var tdScore = document.createElement('td');
            var sotaBadge = document.createElement('span');
            sotaBadge.className = 'badge badge-sota cursor-pointer hover:brightness-110 transition';
            sotaBadge.textContent = info.value + (info.unit || '');
            sotaBadge.setAttribute('role', 'button');
            sotaBadge.setAttribute('title', '클릭하면 검증 소스와 수집일·변경 이력 표시');
            sotaBadge.onclick = (function(mid, bid) {
                return function(e) {
                    e.stopPropagation();
                    if (typeof Modal !== 'undefined' && Modal.showScoreSource) {
                        Modal.showScoreSource(mid, bid);
                    }
                };
            })(info.model_id, benchId);
            tdScore.appendChild(sotaBadge);
            tr.appendChild(tdScore);

            tbody.appendChild(tr);
        }
        entries.slice(0, FIRST).forEach(addRow);
        table.appendChild(tbody);
        container.appendChild(table);
        if (entries.length > FIRST) {
            var more = document.createElement('button');
            more.type = 'button';
            more.className = 'mt-3 px-3 py-1.5 text-sm rounded bg-gray-700 hover:bg-gray-600 text-gray-200';
            more.textContent = '나머지 ' + (entries.length - FIRST).toLocaleString() + '개 벤치마크 모두 보기';
            more.onclick = function() {
                more.disabled = true;
                var i = FIRST;
                (function step() {
                    entries.slice(i, i + CHUNK).forEach(addRow);
                    i += CHUNK;
                    if (i < entries.length) {
                        more.textContent = '불러오는 중… ' + i.toLocaleString() + ' / ' + entries.length.toLocaleString();
                        requestAnimationFrame(step);
                    } else {
                        more.remove();
                    }
                })();
            };
            container.appendChild(more);
        }
    },

    // Time-sliced rendering for long lists/tables: the first `first` items run
    // synchronously (so the tab paints immediately), the rest in ~12 ms slices
    // between which the browser can paint and handle input — no long task
    // freezes the page. Items run in order; a newer call with the same key
    // cancels an unfinished older one (e.g. a filter change re-render).
    renderChunked: function(key, items, fn, opts) {
        opts = opts || {};
        var first = opts.first != null ? opts.first : 150;
        var budget = opts.budget || 12;
        this._chunkGen = this._chunkGen || {};
        var gen = this._chunkGen[key] = (this._chunkGen[key] || 0) + 1;
        var self = this, i = 0, n = Math.min(first, items.length);
        for (; i < n; i++) fn(items[i], i);
        function step() {
            if (self._chunkGen[key] !== gen) return;
            var t0 = performance.now();
            do { fn(items[i], i); i++; } while (i < items.length && performance.now() - t0 < budget);
            if (i < items.length) setTimeout(step, 0);
            else if (opts.done) opts.done();
        }
        if (i < items.length) setTimeout(step, 0);
        else if (opts.done) opts.done();
    },

    // Cached id -> object map for any array of {id} objects (module copies of
    // the model / benchmark lists included). Rebuilt when the array changes.
    idMap: function(arr) {
        if (!arr) return {};
        this._idMaps = this._idMaps || (typeof WeakMap !== 'undefined' ? new WeakMap() : null);
        var c = this._idMaps && this._idMaps.get(arr);
        if (c && c.len === arr.length) return c.map;
        var m = Object.create(null);
        for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].id != null && !(arr[i].id in m)) m[arr[i].id] = arr[i];
        if (this._idMaps) this._idMaps.set(arr, { len: arr.length, map: m });
        return m;
    },

    // id -> model object, rebuilt when the model array changes.
    getModelMap: function() {
        var list = this.data.models || [];
        if (this._modelMapSrc !== list || this._modelMapLen !== list.length) {
            var m = Object.create(null);
            for (var i = 0; i < list.length; i++) m[list[i].id] = list[i];
            this._modelMap = m; this._modelMapSrc = list; this._modelMapLen = list.length;
        }
        return this._modelMap;
    },

    // id -> benchmark object, rebuilt when the benchmark array changes.
    getBenchmarkMap: function() {
        var list = this.data.benchmarks || [];
        if (this._benchMapSrc !== list || this._benchMapLen !== list.length) {
            var m = Object.create(null);
            for (var i = 0; i < list.length; i++) m[list[i].id] = list[i];
            this._benchMap = m; this._benchMapSrc = list; this._benchMapLen = list.length;
        }
        return this._benchMap;
    },

    _renderLeaderboardCards: function() {
        var container = document.getElementById('leaderboard-cards');
        if (!container) return;
        container.textContent = '';
        var self = this;
        var boards = Object.keys(self.data.leaderboards || {});
        if (boards.length === 0) {
            var p = document.createElement('p');
            p.className = 'text-gray-500';
            p.textContent = 'No leaderboard data';
            container.appendChild(p);
            return;
        }
        var boardMeta = {
            'chatbot-arena': { title: 'Chatbot Arena Elo', snapshot: 'snapshot from early 2025 — for reference only' }
        };
        boards.forEach(function(name) {
            var entries = self.data.leaderboards[name];
            var meta = boardMeta[name] || { title: name, snapshot: '' };
            var card = document.createElement('div');
            card.className = 'leaderboard-card';

            var h3 = document.createElement('h3');
            h3.className = 'text-widget text-gray-300 mb-1';
            h3.textContent = meta.title;
            card.appendChild(h3);

            if (meta.snapshot) {
                var snap = document.createElement('p');
                snap.className = 'text-xs text-gray-500 mb-2';
                snap.textContent = meta.snapshot;
                card.appendChild(snap);
            }

            entries.slice(0, 5).forEach(function(e) {
                var row = document.createElement('div');
                row.className = 'flex justify-between text-sm py-1';
                var left = document.createElement('span');
                left.className = 'cursor-pointer hover:text-blue-400 transition';
                left.textContent = '#' + e.rank + ' ' + e.model_id.split('/').pop();
                left.onclick = (function(mid) { return function() {
                    if (typeof Modal !== 'undefined' && Modal.showModel) Modal.showModel(mid);
                }; })(e.model_id);
                var right = document.createElement('span');
                right.className = 'text-gray-400';
                right.textContent = e.score + ' ' + e.metric;
                row.appendChild(left);
                row.appendChild(right);
                card.appendChild(row);
            });

            container.appendChild(card);
        }.bind(this));
    },

    _renderRecentChanges: function() {
        var container = document.getElementById('recent-changes');
        container.textContent = '';
        if (!this.data.changelog.length) {
            var p = document.createElement('p');
            p.className = 'text-gray-500';
            p.textContent = 'No changes recorded yet.';
            container.appendChild(p);
            return;
        }
        // Show recent non-SOTA events first (max 10)
        var events = this.data.changelog.filter(function(c) { return c.type !== 'SOTA'; });
        var sotas = this.data.changelog.filter(function(c) { return c.type === 'SOTA'; }).slice(0, 10);

        events.slice(0, 8).forEach(function(change) {
            var card = document.createElement('div');
            card.className = 'change-card';
            var typeBadge = document.createElement('span');
            typeBadge.className = 'inline-block px-1.5 py-0.5 rounded text-xs mr-2';
            if (change.type === 'Feature') typeBadge.className += ' bg-blue-900 text-blue-300';
            else if (change.type === 'Deploy') typeBadge.className += ' bg-green-900 text-green-300';
            else typeBadge.className += ' bg-purple-900 text-purple-300';
            typeBadge.textContent = change.type;
            card.appendChild(typeBadge);
            card.appendChild(document.createTextNode(change.benchmark_id + ' \u2014 ' + change.new_value));
            container.appendChild(card);
        });

        if (sotas.length > 0) {
            var h4 = document.createElement('h4');
            h4.className = 'text-sm font-semibold text-gray-400 mt-4 mb-2';
            h4.textContent = 'Current SOTA Records';
            container.appendChild(h4);
            sotas.forEach(function(change) {
                var card = document.createElement('div');
                card.className = 'change-card';
                var sotaBadge = document.createElement('span');
                sotaBadge.className = 'inline-block px-1.5 py-0.5 rounded text-xs mr-2 bg-green-900 text-green-300';
                sotaBadge.textContent = 'SOTA';
                card.appendChild(sotaBadge);
                card.appendChild(document.createTextNode(change.benchmark_id + ' \u2014 ' + change.new_model + ' (' + change.new_value + ')'));
                container.appendChild(card);
            });
        }
    },

    _renderRecentDataFeed: function() {
        var container = document.getElementById('recent-data-feed');
        if (!container) return;
        container.textContent = '';

        var sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        var cutoffStr = sevenDaysAgo.toISOString().slice(0, 10);

        // New models in last 7 days
        var newModels = (App.data.models || []).filter(function(m) {
            var d = m.release_date || m.released_at;
            return d && d >= cutoffStr;
        });

        // New scores: scores with source.date >= cutoff
        var newScoresByModel = {};
        (App.data.scores || []).forEach(function(s) {
            if (s.source && s.source.date && s.source.date >= cutoffStr) {
                newScoresByModel[s.model_id] = (newScoresByModel[s.model_id] || 0) + 1;
            }
        });
        var modelsWithNewScores = Object.keys(newScoresByModel)
            .map(function(mid) {
                var m = App.getModelMap()[mid];
                return { id: mid, name: m ? m.name : mid, count: newScoresByModel[mid] };
            })
            .sort(function(a, b) { return b.count - a.count; })
            .slice(0, 8);

        var section = document.createElement('div');
        section.className = 'bg-gray-900 border border-gray-800 rounded-lg p-4';

        var title = document.createElement('h3');
        title.className = 'text-widget text-gray-300 mb-2';
        title.textContent = '🆕 Last 7 days';
        section.appendChild(title);

        var meta = document.createElement('p');
        meta.className = 'text-xs text-gray-500 mb-3';
        meta.textContent = 'Auto-computed from data: ' + newModels.length + ' new models · ' + Object.keys(newScoresByModel).length + ' models received new scores';
        section.appendChild(meta);

        if (newModels.length > 0) {
            var newModelsTitle = document.createElement('div');
            newModelsTitle.className = 'text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1';
            newModelsTitle.textContent = 'New models';
            section.appendChild(newModelsTitle);

            var ul = document.createElement('ul');
            ul.className = 'mb-3';
            newModels.slice(0, 6).forEach(function(m) {
                var li = document.createElement('li');
                li.className = 'flex justify-between text-xs py-0.5 border-b border-gray-800 cursor-pointer hover:bg-gray-800 px-1 -mx-1 rounded';
                li.addEventListener('click', (function(mid) {
                    return function() { Modal.showModel(mid); };
                })(m.id));
                var name = document.createElement('span');
                name.className = 'text-blue-400';
                name.textContent = m.name;
                li.appendChild(name);
                var date = document.createElement('span');
                date.className = 'text-gray-500';
                date.textContent = (m.release_date || m.released_at || '').slice(0, 10);
                li.appendChild(date);
                ul.appendChild(li);
            });
            if (newModels.length > 6) {
                var more = document.createElement('li');
                more.className = 'text-xs text-gray-500 py-0.5';
                more.textContent = '+ ' + (newModels.length - 6) + ' more';
                ul.appendChild(more);
            }
            section.appendChild(ul);
        }

        if (modelsWithNewScores.length > 0) {
            var scoresTitle = document.createElement('div');
            scoresTitle.className = 'text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1';
            scoresTitle.textContent = 'Models with new scores';
            section.appendChild(scoresTitle);

            var sul = document.createElement('ul');
            modelsWithNewScores.forEach(function(m) {
                var li = document.createElement('li');
                li.className = 'flex justify-between text-xs py-0.5 border-b border-gray-800 cursor-pointer hover:bg-gray-800 px-1 -mx-1 rounded';
                li.addEventListener('click', (function(mid) {
                    return function() { Modal.showModel(mid); };
                })(m.id));
                var name = document.createElement('span');
                name.className = 'text-blue-400';
                name.textContent = m.name;
                li.appendChild(name);
                var count = document.createElement('span');
                count.className = 'text-gray-500';
                count.textContent = '+' + m.count + ' score' + (m.count > 1 ? 's' : '');
                li.appendChild(count);
                sul.appendChild(li);
            });
            section.appendChild(sul);
        }

        if (newModels.length === 0 && modelsWithNewScores.length === 0) {
            var empty = document.createElement('p');
            empty.className = 'text-xs text-gray-500';
            empty.textContent = 'No new models or score updates in the last 7 days.';
            section.appendChild(empty);
        }

        container.appendChild(section);
    },

    renderLeaderboard: function() {
        var benchFilterEl = document.getElementById('filter-benchmark');
        var filters = {
            category: document.getElementById('filter-category').value,
            modelType: document.getElementById('filter-type').value,
            source: document.getElementById('filter-source').value,
            benchmark: benchFilterEl ? benchFilterEl.value : '',
            search: document.getElementById('filter-search').value
        };

        var filtered = Filters.apply(this.data.scores, this.data.models, filters);

        // Sort by current column
        var col = this._lbSort.column;
        var asc = this._lbSort.ascending;
        var self = this;
        filtered.sort(function(a, b) {
            var va, vb;
            if (col === 'model') { va = a.model_id.toLowerCase(); vb = b.model_id.toLowerCase(); }
            else if (col === 'benchmark') { va = a.benchmark_id.toLowerCase(); vb = b.benchmark_id.toLowerCase(); }
            else if (col === 'value') { va = a.value; vb = b.value; }
            else if (col === 'source') { va = (a.source && a.source.type) || ''; vb = (b.source && b.source.type) || ''; }
            else if (col === 'date') { va = a.collected_at || ''; vb = b.collected_at || ''; }
            else { va = a.value; vb = b.value; }
            if (va < vb) return asc ? -1 : 1;
            if (va > vb) return asc ? 1 : -1;
            return 0;
        });

        var container = document.getElementById('leaderboard-table-container');
        container.textContent = '';

        var table = document.createElement('table');
        table.className = 'sota-table';

        // Sortable header
        var columns = [
            { key: 'model', label: 'Model' },
            { key: 'benchmark', label: 'Benchmark' },
            { key: 'value', label: 'Score' },
            { key: 'source', label: 'Source' },
            { key: 'date', label: 'Date' }
        ];
        var thead = document.createElement('thead');
        var headerRow = document.createElement('tr');
        columns.forEach(function(c) {
            var th = document.createElement('th');
            th.className = 'sortable';
            th.textContent = c.label;
            if (self._lbSort.column === c.key) {
                var arrow = document.createElement('span');
                arrow.className = 'sort-arrow ' + (self._lbSort.ascending ? 'asc' : 'desc');
                th.appendChild(arrow);
            }
            th.addEventListener('click', function() {
                if (self._lbSort.column === c.key) {
                    self._lbSort.ascending = !self._lbSort.ascending;
                } else {
                    self._lbSort.column = c.key;
                    self._lbSort.ascending = c.key === 'value' ? false : true;
                }
                self.renderLeaderboard();
            });
            headerRow.appendChild(th);
        });
        thead.appendChild(headerRow);
        table.appendChild(thead);

        var tbody = document.createElement('tbody');
        filtered.slice(0, 200).forEach(function(s) {
            var model = self.getModelMap()[s.model_id];
            var tr = document.createElement('tr');

            var tdModel = document.createElement('td');
            var modelSpan = document.createElement('span');
            modelSpan.className = 'cursor-pointer hover:text-blue-400 transition';
            modelSpan.textContent = model ? model.name : s.model_id.split('/').pop();
            modelSpan.onclick = (function(mid) { return function() {
                if (typeof Modal !== 'undefined' && Modal.showModel) Modal.showModel(mid);
            }; })(s.model_id);
            tdModel.appendChild(modelSpan);
            if (model) {
                var badge = document.createElement('span');
                badge.className = 'badge badge-' + model.type;
                badge.textContent = ' ' + model.type;
                tdModel.appendChild(document.createTextNode(' '));
                tdModel.appendChild(badge);
            }
            tr.appendChild(tdModel);

            var tdBench = document.createElement('td');
            var benchObj = self.getBenchmarkMap()[s.benchmark_id];
            var benchSpan = document.createElement('span');
            benchSpan.className = 'cursor-pointer hover:text-blue-400 transition';
            benchSpan.textContent = benchObj ? benchObj.name : s.benchmark_id.toUpperCase();
            benchSpan.onclick = (function(bid) { return function() {
                if (typeof Modal !== 'undefined' && Modal.showBenchmark) Modal.showBenchmark(bid);
            }; })(s.benchmark_id);
            tdBench.appendChild(benchSpan);

            // BMT badge — shown if benchmark is mapped to a BMT registry entry
            if (typeof Modal !== 'undefined' && Modal._bmtData && Modal._bmtData[s.benchmark_id]) {
                var bmtBadge = document.createElement('span');
                bmtBadge.className = 'inline-block ml-1 px-1.5 rounded align-middle';
                bmtBadge.style.cssText = 'font-size:10px;font-weight:700;background:#064e3b;color:#6ee7b7;border:1px solid #047857;letter-spacing:0.5px;cursor:help';
                bmtBadge.title = 'BMT registry: ' + (Modal._bmtData[s.benchmark_id].bmt_title || '');
                bmtBadge.textContent = 'BMT';
                tdBench.appendChild(document.createTextNode(' '));
                tdBench.appendChild(bmtBadge);
            }
            tr.appendChild(tdBench);

            var tdScore = document.createElement('td');
            if (s.is_sota) {
                var sotaBadge = document.createElement('span');
                sotaBadge.className = 'badge badge-sota';
                sotaBadge.textContent = 'SOTA';
                tdScore.appendChild(sotaBadge);
                tdScore.appendChild(document.createTextNode(' '));
            }
            tdScore.appendChild(document.createTextNode(s.value));
            tr.appendChild(tdScore);

            var tdSrc = document.createElement('td');
            tdSrc.textContent = (s.source && s.source.type) || '\u2014';
            tr.appendChild(tdSrc);

            var tdDate = document.createElement('td');
            tdDate.className = 'text-gray-400';
            tdDate.textContent = s.collected_at;
            tr.appendChild(tdDate);

            tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        container.appendChild(table);

        if (filtered.length > 200) {
            var note = document.createElement('p');
            note.className = 'text-gray-500 mt-2';
            note.textContent = 'Showing 200 of ' + filtered.length;
            container.appendChild(note);
        }
    },

    renderTrends: function() {
        // Each section is its own task (same order as before) so the tab paints
        // after the first one instead of blocking until every chart is built.
        var self = this;
        this.renderChunked('trends', [
            function() { self._renderSOTAChangeLog(); },
            function() { self._renderCorrelationChart(); },
            function() { self._renderPricingChart(); },
            // SOTA highlights + trend overview always render (don't depend on benchmark selection)
            function() { App._renderSotaHighlights(); },
            function() { App._renderTrendOverview(); },
            function() { self._renderTrendBenchmark(); }
        ], function(fn) { fn(); }, { first: 1, budget: 8 });
    },

    // The Trends sections that read score history (handover log, SOTA trend
    // overview, per-benchmark SOTA trend).
    _renderTrendsHistory: function() {
        var self = this;
        // Own key: must not cancel a still-running full Trends render.
        this.renderChunked('trends-history', [
            function() { self._renderSOTAChangeLog(); },
            function() { App._renderTrendOverview(); },
            function() { self._renderSOTATrend(document.getElementById('trend-benchmark').value || null); }
        ], function(fn) { fn(); }, { first: 1, budget: 8 });
    },

    _renderTrendBenchmark: function() {
        var benchId = document.getElementById('trend-benchmark').value;
        if (!benchId) { this._renderSOTATrend(null); return; }

        var self = this;
        this._renderSOTATrend(benchId);
        var bench = this.getBenchmarkMap()[benchId];
        var benchName = bench ? bench.name : benchId;

        // Get all scores for this benchmark, sorted descending
        var entries = [];
        this.data.scores.forEach(function(s) {
            if (s.benchmark_id === benchId) {
                var model = self.getModelMap()[s.model_id];
                entries.push({
                    model_id: s.model_id,
                    name: model ? model.name : s.model_id.split('/').pop(),
                    value: s.value,
                    source: (s.source && s.source.type) || 'unknown'
                });
            }
        });
        entries.sort(function(a, b) { return b.value - a.value; });
        entries = entries.slice(0, 25);

        // Bar chart: top models for selected benchmark
        var trendChart = Charts._getOrCreate('trend-chart');
        if (trendChart) {
            var colors = entries.map(function(e, i) {
                if (e.source === 'pdf') return Theme.sourcePdf;
                return Theme.rankColor(i);
            });
            trendChart.setOption({
                title: { text: benchName + ' — Model Rankings', left: 'center', textStyle: { color: Theme.textPrimary } },
                tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
                grid: { left: 8, right: 16, bottom: 60, top: 40, containLabel: true },
                xAxis: {
                    type: 'category',
                    data: entries.map(function(e) { return e.name; }),
                    axisLabel: { color: Theme.textMuted, fontSize: 9, rotate: 35 },
                    axisLine: { lineStyle: { color: Theme.borderStrong } }
                },
                yAxis: {
                    type: 'value',
                    axisLabel: { color: Theme.textMuted },
                    splitLine: { lineStyle: { color: Theme.border } }
                },
                series: [{
                    type: 'bar',
                    data: entries.map(function(e, i) {
                        return { value: e.value, itemStyle: { color: colors[i] } };
                    }),
                    label: { show: true, position: 'top', color: Theme.textSecondary, fontSize: 9,
                        formatter: function(p) { return p.value > 500 ? Math.round(p.value) : p.value.toFixed(1); }
                    }
                }]
            }, true);
        }

        // Radar chart: compare top 6 models across all benchmarks in same category
        var category = bench ? bench.category : 'other';
        var sameCatBenches = this.data.benchmarks.filter(function(b) {
            return b.category === category;
        }).slice(0, 8);
        var sameCatIds = sameCatBenches.map(function(b) { return b.id; });

        // Pick top 6 models from the selected benchmark
        var topModels = entries.slice(0, 6);
        var grouped = Filters.groupByModel(this.data.scores);

        var radarData = topModels.map(function(m) {
            return {
                name: m.name,
                scores: {}
            };
        });
        topModels.forEach(function(m, i) {
            var g = grouped[m.model_id] || {};
            sameCatIds.forEach(function(bid) {
                radarData[i].scores[bid] = g[bid] || 0;
            });
        });

        Charts.renderRadar('radar-chart', radarData, sameCatIds);

        // Heatmap: all models × benchmarks in this category
        var hmModelIds = Object.keys(grouped);
        // Filter to models that have at least one score in this category
        hmModelIds = hmModelIds.filter(function(mid) {
            return sameCatIds.some(function(bid) { return grouped[mid] && grouped[mid][bid]; });
        }).slice(0, 25);
        var hmMatrix = hmModelIds.map(function(m) {
            return sameCatIds.map(function(b) { return (grouped[m] && grouped[m][b]) || null; });
        });
        var hmNames = hmModelIds.map(function(m) { return m.split('/').pop(); });
        var hmBenchNames = sameCatIds.map(function(bid) {
            var b = self.getBenchmarkMap()[bid];
            return b ? b.name : bid;
        });
        Charts.renderHeatmap('heatmap-chart', hmNames, hmBenchNames, hmMatrix);
    },

    _renderSotaHighlights: function() {
        var container = document.getElementById('sota-highlights-list');
        if (!container) return;
        container.textContent = '';

        // Build list of SOTA scores: for each benchmark, find the highest-value score.
        // Sort by source.date desc.
        var benchSota = {};
        (App.data.scores || []).forEach(function(s) {
            if (!s.is_sota) return;
            var existing = benchSota[s.benchmark_id];
            if (!existing || (s.value > existing.value)) {
                benchSota[s.benchmark_id] = s;
            }
        });

        var sotaList = Object.values(benchSota);
        // Sort by source.date descending; fallback to value desc
        sotaList.sort(function(a, b) {
            var ad = (a.source && a.source.date) || '';
            var bd = (b.source && b.source.date) || '';
            if (ad !== bd) return bd.localeCompare(ad);
            return b.value - a.value;
        });

        if (sotaList.length === 0) {
            var empty = document.createElement('p');
            empty.className = 'text-gray-500 text-sm';
            empty.textContent = 'No SOTA-flagged scores in the dataset.';
            container.appendChild(empty);
            return;
        }

        var grid = document.createElement('div');
        grid.className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3';

        var topN = Math.min(sotaList.length, 30);
        for (var i = 0; i < topN; i++) {
            var s = sotaList[i];
            var bench = (App.data.benchmarks || []).find(function(b) { return b.id === s.benchmark_id; });
            var model = (App.data.models || []).find(function(m) { return m.id === s.model_id; });

            var card = document.createElement('div');
            card.className = 'bg-gray-900 border border-gray-800 rounded-lg p-3 hover:border-blue-500 cursor-pointer transition';
            (function(mid) {
                card.addEventListener('click', function() {
                    if (typeof Modal !== 'undefined' && Modal.showModel) Modal.showModel(mid);
                });
            })(s.model_id);

            var topRow = document.createElement('div');
            topRow.className = 'flex justify-between items-start mb-1';
            var benchName = document.createElement('div');
            benchName.className = 'text-xs text-gray-400 uppercase tracking-wider';
            benchName.textContent = bench ? bench.name : s.benchmark_id;
            topRow.appendChild(benchName);
            var dateBadge = document.createElement('div');
            dateBadge.className = 'text-xs text-gray-600';
            dateBadge.textContent = (s.source && s.source.date) ? s.source.date : '—';
            topRow.appendChild(dateBadge);
            card.appendChild(topRow);

            var midRow = document.createElement('div');
            midRow.className = 'flex justify-between items-baseline';
            var modelName = document.createElement('div');
            modelName.className = 'text-sm text-blue-400 font-semibold truncate';
            modelName.textContent = model ? model.name : s.model_id;
            midRow.appendChild(modelName);
            var val = document.createElement('div');
            val.className = 'text-lg font-mono text-yellow-300';
            val.textContent = (typeof s.value === 'number') ? s.value.toFixed(1) : s.value;
            midRow.appendChild(val);
            card.appendChild(midRow);

            var bottom = document.createElement('div');
            bottom.className = 'text-xs text-gray-500';
            bottom.textContent = (model && model.vendor) || '';
            card.appendChild(bottom);

            grid.appendChild(card);
        }
        container.appendChild(grid);

        if (sotaList.length > topN) {
            var more = document.createElement('p');
            more.className = 'text-xs text-gray-500 mt-3';
            more.textContent = 'Showing top ' + topN + ' SOTA records out of ' + sotaList.length + '.';
            container.appendChild(more);
        }
    },

    _renderTrendOverview: function() {
        var host = document.getElementById('trend-overview-chart');
        if (!host || typeof echarts === 'undefined') return;

        var catSel = document.getElementById('trend-overview-cat');
        var topNSel = document.getElementById('trend-overview-topn');
        var historyDates = App.histDates();

        function showMsg(text) {
            host.textContent = '';
            var p = document.createElement('p');
            p.className = 'text-gray-500 text-sm p-4';
            p.textContent = text;
            host.appendChild(p);
        }

        if (historyDates.length < 1) {
            showMsg('No history snapshots yet. Daily snapshots accumulating.');
            return;
        }

        // Populate category dropdown (once)
        if (catSel && catSel.options.length <= 1) {
            var cats = {};
            (App.data.benchmarks || []).forEach(function(b) { if (b.category) cats[b.category] = true; });
            Object.keys(cats).sort().forEach(function(c) {
                var opt = document.createElement('option');
                opt.value = c;
                opt.textContent = c;
                catSel.appendChild(opt);
            });
        }

        function render() {
            var selectedCat = catSel ? catSel.value : 'all';
            var topN = topNSel ? parseInt(topNSel.value, 10) : 15;
            var benches = (App.data.benchmarks || []).filter(function(b) {
                return selectedCat === 'all' || b.category === selectedCat;
            });

            // For each benchmark, find SOTA over time across history snapshots
            var benchSeries = [];
            benches.forEach(function(b) {
                if (!App.hist.byBench[b.id]) return;
                var pts = App.histBenchMax(b.id);
                var hasData = pts.some(function(v) { return v != null; });
                if (!hasData) return;
                var latest = pts.slice().reverse().find(function(v) { return v != null; });
                benchSeries.push({ name: b.name, data: pts, latest: latest });
            });
            benchSeries.sort(function(a, b) { return (b.latest || 0) - (a.latest || 0); });
            benchSeries = benchSeries.slice(0, topN);

            if (benchSeries.length === 0) {
                showMsg('No benchmark data in history snapshots for the selected category.');
                return;
            }

            var chart = echarts.getInstanceByDom(host);
            if (chart) chart.dispose();
            chart = echarts.init(host, 'dark');
            chart.setOption({
                backgroundColor: 'transparent',
                tooltip: { trigger: 'axis' },
                legend: {
                    textStyle: { color: '#d1d5db', fontSize: 9 },
                    top: 0,
                    type: 'scroll',
                },
                grid: { left: 50, right: 30, top: 50, bottom: 40 },
                xAxis: {
                    type: 'category',
                    data: historyDates,
                    axisLabel: { color: '#9ca3af', fontSize: 10 },
                },
                yAxis: {
                    type: 'value',
                    name: 'SOTA score',
                    axisLabel: { color: '#9ca3af', fontSize: 10 },
                    splitLine: { lineStyle: { color: 'rgba(160,160,160,0.15)' } },
                },
                series: benchSeries.map(function(s) {
                    return {
                        name: s.name,
                        type: 'line',
                        data: s.data,
                        smooth: true,
                        connectNulls: true,
                        showSymbol: false,
                    };
                }),
            });
            window.addEventListener('resize', function() { chart.resize(); });
        }

        if (catSel) catSel.onchange = render;
        if (topNSel) topNSel.onchange = render;
        render();
    },

    _renderSOTAChangeLog: function() {
        var self = this;
        var container = document.getElementById('sota-changelog');
        if (!container) return;
        container.textContent = '';

        var dates = this.histDates();
        if (dates.length < 2) {
            var p = document.createElement('p');
            p.className = 'text-gray-500 text-sm';
            p.textContent = 'Need at least two historical snapshots to compute a handover log. Come back tomorrow.';
            container.appendChild(p);
            return;
        }

        var changes = this.histSotaChanges();

        // Order: handovers first (model changes), then new benchmarks, newest date first
        changes.sort(function(a, b) {
            if (a.date !== b.date) return a.date < b.date ? 1 : -1;
            if (!!a.isNew !== !!b.isNew) return a.isNew ? 1 : -1;
            return 0;
        });

        if (changes.length === 0) {
            var none = document.createElement('p');
            none.className = 'text-gray-500 text-sm';
            none.textContent = 'No SOTA changes across tracked dates.';
            container.appendChild(none);
            return;
        }

        var handovers = changes.filter(function(c) { return !c.isNew; });
        var newAdds = changes.filter(function(c) { return c.isNew; });

        function benchName(bid) {
            var b = self.getBenchmarkMap()[bid];
            return b ? b.name : bid;
        }
        function modelName(mid) {
            var m = self.getModelMap()[mid];
            return m ? m.name : mid.split('/').pop();
        }

        if (handovers.length) {
            var h = document.createElement('h4');
            h.className = 'text-xs uppercase tracking-wider text-gray-500 mb-2';
            h.textContent = 'Handovers (' + handovers.length + ')';
            container.appendChild(h);

            // ~1.3k rows: first rows now, the rest time-sliced into this list.
            var list = document.createElement('div');
            container.appendChild(list);
            self.renderChunked('trends-handovers', handovers, function(c) {
                var row = document.createElement('div');
                row.className = 'py-1.5 border-b border-gray-800 last:border-b-0 flex items-baseline gap-3 flex-wrap';

                var bench = document.createElement('span');
                bench.className = 'text-gray-200 font-medium cursor-pointer hover:text-blue-400';
                bench.textContent = benchName(c.benchmark_id);
                bench.onclick = function() { Modal.showBenchmark(c.benchmark_id); };
                row.appendChild(bench);

                var flow = document.createElement('span');
                flow.className = 'text-gray-500 text-xs';
                flow.textContent = modelName(c.from_model) + ' (' + c.from_value + ') → ' + modelName(c.to_model) + ' (' + c.to_value + ')';
                row.appendChild(flow);

                var when = document.createElement('span');
                when.className = 'text-xs text-gray-600 ml-auto';
                when.textContent = c.date;
                row.appendChild(when);

                list.appendChild(row);
            }, { first: 100 });
        }

        if (newAdds.length) {
            var h2 = document.createElement('h4');
            h2.className = 'text-xs uppercase tracking-wider text-gray-500 mt-6 mb-2';
            h2.textContent = 'New benchmarks tracked (' + newAdds.length + ')';
            container.appendChild(h2);

            var summary = document.createElement('p');
            summary.className = 'text-gray-500 text-sm';
            summary.textContent = newAdds.slice(0, 8).map(function(c) { return benchName(c.benchmark_id); }).join(', ') +
                (newAdds.length > 8 ? ', … +' + (newAdds.length - 8) + ' more' : '');
            container.appendChild(summary);
        }
    },

    // Pearson r between the 15 best-covered percentage-like benchmarks.
    _computeCorrelation: function() {
        var self = this;
        // Build model→{benchId: value} table
        var modelScores = {};
        this.data.scores.forEach(function(s) {
            if (typeof s.value !== 'number') return;
            if (!modelScores[s.model_id]) modelScores[s.model_id] = {};
            // Prefer higher score if duplicates exist
            var prev = modelScores[s.model_id][s.benchmark_id];
            if (prev === undefined || s.value > prev) modelScores[s.model_id][s.benchmark_id] = s.value;
        });

        // Count coverage per benchmark, pick top 15 where the value range looks
        // like a percentage (so correlation is meaningful).
        var benchCount = {};
        var benchMax = {};
        var models = Object.values(modelScores);
        models.forEach(function(bm) {
            Object.keys(bm).forEach(function(bid) {
                benchCount[bid] = (benchCount[bid] || 0) + 1;
                benchMax[bid] = Math.max(benchMax[bid] || 0, bm[bid]);
            });
        });

        var candidateIds = Object.keys(benchCount).filter(function(bid) {
            return benchCount[bid] >= 10 && benchMax[bid] <= 100;
        });
        candidateIds.sort(function(a, b) { return benchCount[b] - benchCount[a]; });
        var topIds = candidateIds.slice(0, 15);
        if (topIds.length < 3) return { topIds: topIds, data: [], labels: [] };

        function pearson(a, b) {
            var n = a.length;
            if (n < 5) return null;
            var sumA = 0, sumB = 0;
            for (var i = 0; i < n; i++) { sumA += a[i]; sumB += b[i]; }
            var meanA = sumA / n, meanB = sumB / n;
            var num = 0, denA = 0, denB = 0;
            for (var j = 0; j < n; j++) {
                var dA = a[j] - meanA, dB = b[j] - meanB;
                num += dA * dB; denA += dA * dA; denB += dB * dB;
            }
            var denom = Math.sqrt(denA * denB);
            return denom > 0 ? num / denom : null;
        }

        // Only models scored on at least one of the chosen benchmarks matter
        // (same pairs, same order as scanning every model).
        var relevant = models.filter(function(bm) {
            for (var k = 0; k < topIds.length; k++) if (bm[topIds[k]] !== undefined) return true;
            return false;
        });
        var data = [];
        for (var i = 0; i < topIds.length; i++) {
            for (var j = 0; j < topIds.length; j++) {
                var bidA = topIds[i], bidB = topIds[j];
                var va = [], vb = [];
                for (var m = 0; m < relevant.length; m++) {
                    var bm = relevant[m];
                    if (bm[bidA] !== undefined && bm[bidB] !== undefined) {
                        va.push(bm[bidA]); vb.push(bm[bidB]);
                    }
                }
                var r = (i === j) ? 1 : pearson(va, vb);
                data.push([j, i, r === null ? null : +r.toFixed(2), va.length]);
            }
        }

        var labels = topIds.map(function(bid) {
            var b = self.getBenchmarkMap()[bid];
            var name = b ? b.name : bid;
            return name.replace('SWE-bench ', 'SWE-').replace('Terminal-Bench ', 'T-Bench ').replace("Humanity's Last Exam", 'HLE');
        });
        return { topIds: topIds, data: data, labels: labels };
    },

    _renderCorrelationChart: function() {
        var self = this;
        var el = document.getElementById('correlation-chart');
        if (!el) return;

        // The matrix only depends on the score array: computed once per array
        // (Trends re-renders on every visit and filter change).
        var cc = this._corrCache;
        if (!cc || cc.src !== this.data.scores || cc.len !== this.data.scores.length) {
            cc = this._corrCache = this._computeCorrelation();
            cc.src = this.data.scores; cc.len = this.data.scores.length;
        }
        if (cc.topIds.length < 3) {
            el.textContent = '';
            var p = document.createElement('p');
            p.className = 'text-gray-500 text-sm';
            p.textContent = 'Not enough benchmarks meet the coverage threshold (N ≥ 10 models).';
            el.appendChild(p);
            return;
        }
        var data = cc.data, labels = cc.labels;

        var chart = Charts._getOrCreate('correlation-chart');
        if (!chart) return;
        chart.setOption({
            backgroundColor: 'transparent',
            tooltip: {
                formatter: function(p) {
                    var r = p.value[2];
                    var n = p.value[3];
                    if (r === null) return labels[p.value[1]] + ' ↔ ' + labels[p.value[0]] + '<br/>(N = ' + n + ': too few shared models)';
                    return labels[p.value[1]] + ' ↔ ' + labels[p.value[0]] + '<br/>r = ' + r.toFixed(2) + ' (N = ' + n + ')';
                }
            },
            grid: { left: 140, right: 30, top: 20, bottom: 110 },
            xAxis: {
                type: 'category', data: labels,
                axisLabel: { rotate: 45, fontSize: 10, color: Theme.textMuted },
                axisLine: { lineStyle: { color: Theme.borderStrong } }
            },
            yAxis: {
                type: 'category', data: labels,
                axisLabel: { fontSize: 10, color: Theme.textMuted },
                axisLine: { lineStyle: { color: Theme.borderStrong } }
            },
            visualMap: {
                min: -1, max: 1, calculable: true, orient: 'horizontal',
                left: 'center', bottom: 30,
                inRange: { color: ['#ef4444', '#1f2937', '#10b981'] },
                textStyle: { color: Theme.textMuted },
                text: ['r = +1', 'r = -1']
            },
            series: [{
                type: 'heatmap',
                data: data.map(function(d) { return [d[0], d[1], d[2]]; }),
                label: {
                    show: true, fontSize: 9, color: Theme.textPrimary,
                    formatter: function(p) { return p.value[2] === null ? '—' : p.value[2].toFixed(2); }
                }
            }]
        }, true);
    },

    _renderPricingChart: function() {
        var self = this;
        var el = document.getElementById('pricing-chart');
        if (!el) return;

        // pricing is exported as object keyed by model_id, not an array.
        // Normalise to array of {model_id, price_per_1m_output, intelligence_index, tokens_per_second}.
        var pricingRaw = this.data.pricing || {};
        var pricing = Array.isArray(pricingRaw)
            ? pricingRaw
            : Object.keys(pricingRaw).map(function(mid) {
                var p = pricingRaw[mid] || {};
                return {
                    model_id: mid,
                    price_per_1m_output: typeof p.output === 'number' ? p.output : p.price_per_1m_output,
                    intelligence_index: p.intelligence_index,
                    tokens_per_second: p.tokens_per_second
                };
            });
        var points = pricing
            .filter(function(p) {
                return typeof p.intelligence_index === 'number' && typeof p.price_per_1m_output === 'number';
            })
            .map(function(p) {
                var model = self.getModelMap()[p.model_id];
                return {
                    name: model ? model.name : p.model_id.split('/').pop(),
                    value: [p.price_per_1m_output, p.intelligence_index, p.tokens_per_second || 0],
                    vendor: model ? model.vendor : p.model_id.split('/')[0],
                    model_id: p.model_id
                };
            });

        if (points.length === 0) {
            el.textContent = '';
            var msg = document.createElement('p');
            msg.className = 'text-gray-500 text-sm';
            msg.textContent = 'No pricing data available.';
            el.appendChild(msg);
            return;
        }

        var vendorColors = {
            'Anthropic': Theme.series[0],
            'OpenAI': Theme.series[1],
            'Google': Theme.series[2],
            'Moonshot AI': Theme.series[3],
            'DeepSeek': Theme.series[4],
            'Zhipu AI': Theme.series[5],
            'xAI': '#ec4899',
            'Meta': '#60a5fa'
        };

        // Group by vendor for colored legend
        var vendorGroups = {};
        points.forEach(function(p) {
            var v = p.vendor || 'Other';
            if (!vendorGroups[v]) vendorGroups[v] = [];
            vendorGroups[v].push(p);
        });

        var series = Object.keys(vendorGroups).map(function(vendor) {
            return {
                name: vendor,
                type: 'scatter',
                data: vendorGroups[vendor],
                symbolSize: function(val) {
                    var tps = val[2];
                    if (!tps) return 16;
                    return 10 + Math.min(18, tps / 10);
                },
                itemStyle: { color: vendorColors[vendor] || Theme.textMuted, opacity: 0.85 },
                label: {
                    show: true, position: 'right', fontSize: 9, color: Theme.textMuted,
                    formatter: function(p) { return p.data.name; }
                },
                emphasis: {
                    focus: 'series',
                    label: { fontSize: 11, color: Theme.textPrimary }
                }
            };
        });

        var chart = Charts._getOrCreate('pricing-chart');
        if (!chart) return;
        chart.setOption({
            backgroundColor: 'transparent',
            tooltip: {
                trigger: 'item',
                formatter: function(p) {
                    var d = p.data;
                    return '<strong>' + d.name + '</strong><br/>' +
                        'Intelligence: ' + d.value[1] + '<br/>' +
                        'Output price: $' + d.value[0].toFixed(2) + ' / 1M<br/>' +
                        (d.value[2] ? 'Speed: ' + d.value[2].toFixed(1) + ' tok/s<br/>' : '') +
                        '<span style="color:' + Theme.textDim + ';font-size:10px">' + d.model_id + '</span>';
                }
            },
            legend: {
                data: Object.keys(vendorGroups),
                textStyle: { color: Theme.textMuted },
                bottom: 0
            },
            grid: { left: 60, right: 100, top: 20, bottom: 60 },
            xAxis: {
                type: 'log', name: 'Output price ($/1M tokens, log)', nameLocation: 'middle', nameGap: 30,
                nameTextStyle: { color: Theme.textMuted, fontSize: 11 },
                axisLabel: { color: Theme.textMuted, formatter: function(v) { return '$' + v; } },
                axisLine: { lineStyle: { color: Theme.borderStrong } },
                splitLine: { lineStyle: { color: Theme.border } }
            },
            yAxis: {
                type: 'value', name: 'Intelligence Index', nameLocation: 'middle', nameGap: 40,
                nameTextStyle: { color: Theme.textMuted, fontSize: 11 },
                axisLabel: { color: Theme.textMuted },
                axisLine: { lineStyle: { color: Theme.borderStrong } },
                splitLine: { lineStyle: { color: Theme.border } }
            },
            series: series
        }, true);
    },

    _renderSOTATrend: function(selectedBenchId) {
        var el = document.getElementById('sota-trend-chart');
        if (!el) return;
        var chart = Charts._getOrCreate('sota-trend-chart');
        if (!chart) return;

        var self = this;
        var dates = this.histDates();
        if (dates.length === 0) {
            el.textContent = 'No history data available yet.';
            return;
        }

        // Determine which benchmarks to show
        var benchIds;
        if (selectedBenchId) {
            benchIds = [selectedBenchId];
        } else {
            // Show top benchmarks by coverage
            var benchCount = {};
            self.histBenchIds().forEach(function(bid) { benchCount[bid] = self.histBenchCoverage(bid); });
            benchIds = Object.keys(benchCount).sort(function(a, b) {
                return benchCount[b] - benchCount[a];
            }).slice(0, 10);
        }

        // For each date × benchmark, find SOTA (max score)
        var series = benchIds.map(function(bid) {
            var bench = self.getBenchmarkMap()[bid];
            var benchName = bench ? bench.name : bid;

            var dataPoints = self.histBenchMax(bid);

            return {
                name: benchName,
                type: 'line',
                smooth: true,
                connectNulls: true,
                symbol: 'circle',
                symbolSize: 8,
                data: dataPoints,
                emphasis: { focus: 'series' }
            };
        });

        // Filter out series with all nulls
        series = series.filter(function(s) {
            return s.data.some(function(v) { return v !== null; });
        });

        var title = selectedBenchId
            ? (self.getBenchmarkMap()[selectedBenchId] || {}).name + ' — SOTA Trend'
            : 'SOTA Score Trends (Top 10 Benchmarks)';

        chart.setOption({
            title: { text: title, left: 'center', textStyle: { color: Theme.textPrimary, fontSize: 13 } },
            tooltip: {
                trigger: 'axis',
                formatter: function(params) {
                    var lines = [params[0].axisValue];
                    params.forEach(function(p) {
                        if (p.value !== null && p.value !== undefined) {
                            var display = p.value > 500 ? Math.round(p.value) : p.value.toFixed(1);
                            lines.push(p.marker + ' ' + p.seriesName + ': ' + display);
                        }
                    });
                    return lines.join('<br>');
                }
            },
            legend: {
                bottom: 0, type: 'scroll',
                textStyle: { color: Theme.textMuted, fontSize: 10 }
            },
            grid: { left: 50, right: 20, top: 40, bottom: 50 },
            xAxis: {
                type: 'category',
                data: dates,
                axisLabel: { color: Theme.textMuted },
                axisLine: { lineStyle: { color: Theme.borderStrong } }
            },
            yAxis: {
                type: 'value',
                axisLabel: { color: Theme.textMuted },
                splitLine: { lineStyle: { color: Theme.border } }
            },
            series: series
        }, true);

        // Add data collection annotation
        if (!selectedBenchId && dates.length >= 2) {
            var container = document.getElementById('sota-trend-container');
            var existing = container.querySelector('.trend-note');
            if (existing) existing.remove();
            var note = document.createElement('p');
            note.className = 'trend-note text-xs text-gray-500 mt-2';
            var counts = self.histCounts(), c0 = counts[0] || 0, c1 = counts[counts.length - 1] || 0;
            note.textContent = 'Data points: ' + dates.join(', ') + ' — '
                + c0 + ' → ' + c1 + ' scores'
                + ' (growth: ' + Math.round((c1 / c0 - 1) * 100) + '%)';
            container.appendChild(note);
        }
    },

    renderResources: function() {
        var pdfsContainer = document.getElementById('resource-pdfs');
        var sitesContainer = document.getElementById('resource-sites');
        if (!pdfsContainer || !sitesContainer) return;
        pdfsContainer.textContent = '';
        sitesContainer.textContent = '';

        var pdfDocs = [
            { name: 'Gemini 4 Neon Model Card', file: 'Gemini-4-Neon-Model-Card.pdf', vendor: 'Google DeepMind', date: 'Nov 2026', url: 'https://storage.googleapis.com/deepmind-media/Model-Cards/Gemini-4-Neon-Model-Card.pdf' },
            { name: 'Gemini 4 Neon — Model evaluation (approach, methodology & results)', file: 'Gemini-4-Neon-Evals-Methodology.pdf', vendor: 'Google DeepMind', date: 'Nov 2026', url: 'https://storage.googleapis.com/deepmind-media/gemini/gemini_4_neon_model_evaluation.pdf' },
            { name: 'Gemini 4 Hydrogen Model Card', file: 'Gemini-4-Hydrogen-Model-Card.pdf', vendor: 'Google DeepMind', date: 'Nov 2026', url: 'https://storage.googleapis.com/deepmind-media/Model-Cards/Gemini-4-Hydrogen-Model-Card.pdf' },
            { name: 'Gemini 4 Hydrogen — Model evaluation (approach, methodology & results)', file: 'Gemini-4-Hydrogen-Evals-Methodology.pdf', vendor: 'Google DeepMind', date: 'Nov 2026', url: 'https://deepmind.google/models/evals-methodology/gemini-4-hydrogen' },
            { name: 'Remote Labor Index: Measuring AI Automation of Remote Work (arXiv 2510.26787v1)', file: 'Remote-Labor-Index-arXiv-2510.26787v1.pdf', vendor: 'CAIS & Scale AI', date: 'Oct 2025', url: 'https://arxiv.org/abs/2510.26787' },
            { name: 'Claude Fable 5.2 & Claude Mythos 5.2 System Card', file: 'Claude-Fable-5-2-Mythos-5-2-System-Card.pdf', vendor: 'Anthropic', date: 'Nov 2026', url: 'https://assets.claude.com/27d60918d218125e7504bc7354c4b4626ec56b11.pdf' },
            { name: 'Gemini 4 Carbon Model Card', file: 'Gemini-4-Carbon-Model-Card.pdf', vendor: 'Google DeepMind', date: 'Nov 2026', url: 'https://storage.googleapis.com/deepmind-media/Model-Cards/Gemini-4-Carbon-Model-Card.pdf' },
            { name: 'Gemini 4 Carbon Model Evaluation', file: 'Gemini-4-Carbon-Evals-Methodology.pdf', vendor: 'Google DeepMind', date: 'Oct 2026', url: 'https://storage.googleapis.com/deepmind-media/gemini/gemini_4_carbon_model_evaluation.pdf' },
            { name: 'ChatGPT Images 2.6 System Card (GPT-Image-2.6 Sunburst / Flare)', file: 'openai_chatgpt-images-2.6_system-card_2026-11-04.pdf', vendor: 'OpenAI', date: 'Nov 2026', url: 'https://deploymentsafety.openai.com/chatgpt-images-2-6' },
            { name: 'MOSS-Image Technical Report', file: 'openmoss_moss-image_tech_report_2026-10.pdf', vendor: 'OpenMOSS', date: 'Oct 2026', url: 'https://github.com/OpenMOSS/MOSS-Image' },
            { name: 'GPT-6.3 Astra System Card', file: 'openai_gpt-6.3-astra_system-card_2026-12-11.pdf', vendor: 'OpenAI', date: 'Dec 2026', url: 'https://deploymentsafety.openai.com/gpt-6-3-astra' },
            { name: 'GPT-6.2 System Card (Astra and Sol)', file: 'openai_gpt-6.2-astra-sol_system-card_2026-11-17.pdf', vendor: 'OpenAI', date: 'Nov 2026', url: 'https://deploymentsafety.openai.com/gpt-6-2-astra-sol' },
            { name: 'GPT-6.1 Terra System Card Addendum', file: 'GPT-6-1-Terra-System-Card-Addendum.pdf', vendor: 'OpenAI', date: 'Oct 2026', url: 'https://deploymentsafety.openai.com/gpt-6-1-terra' },
            { name: 'Claude Opus 4.8 System Card', file: 'claude_opus_4_8_system_card.pdf', vendor: 'Anthropic', date: 'May 2026', url: 'https://www.anthropic.com/news/claude-opus-4-8' },
            { name: 'AutoScientists — Self-Organizing Agent Teams', file: 'autoscientists_2605.28655.pdf', vendor: 'Harvard', date: 'May 2026', url: 'https://arxiv.org/abs/2605.28655' },
            { name: 'SkillOpt — Self-Evolving Agent Skills', file: 'skillopt_2605.23904.pdf', vendor: 'Microsoft', date: 'May 2026', url: 'https://arxiv.org/abs/2605.23904' },
            { name: 'Claude Opus 5.5 System Card', file: 'anthropic_claude-opus-5.5_system-card_2026-09.pdf', vendor: 'Anthropic', date: 'Sep 2026', url: 'https://www-cdn.anthropic.com/fc1b44717c85dc068bc6ba5024219938094694bd/Claude%20Opus%205.5%20System%20Card.pdf' },
            { name: 'GPT-6 Astra System Card (rev. 2026-09-22, + Appendix A: GPT-6 Sol / Luna)', file: 'openai_gpt-6-astra_system-card_2026-09-22_rev_sol_luna_appendix.pdf', vendor: 'OpenAI', date: 'Sep 2026', url: 'https://deploymentsafety.openai.com/gpt-6-astra/gpt-6-astra.pdf' },
            { name: 'MiMo-V2.6 Technical Report', file: 'xiaomi_mimo-v2.6_tech_report_2026-09.pdf', vendor: 'Xiaomi', date: 'Sep 2026', url: 'https://huggingface.co/XiaomiMiMo/MiMo-V2.6-Pro-RL/blob/main/MiMo_V2_6_technical_report.pdf' },
            { name: 'GPT-6 Astra System Card (original 2026-09-04)', file: 'openai_gpt-6-astra_system-card_2026-09.pdf', vendor: 'OpenAI', date: 'Sep 2026', url: 'https://deploymentsafety.openai.com/gpt-6-astra/gpt-6-astra.pdf' },
            { name: 'GPT-5.6 GA System Card', file: 'GPT-5-6-System-Card.pdf', vendor: 'OpenAI', date: 'Jul 2026', url: 'https://deploymentsafety.openai.com/gpt-5-6/gpt-5-6.pdf' },
            { name: 'GPT-5.5 System Card', file: 'GPT-5-5-System-Card.pdf', vendor: 'OpenAI', date: 'Apr 2026', url: 'https://deploymentsafety.openai.com/gpt-5-5/introduction' },
            { name: 'AgentGym2 (De-Idealized Agent Bench)', file: 'agentgym2_arxiv_2607.05174.pdf', vendor: 'Fudan NLP', date: 'Jul 2026', url: 'https://arxiv.org/abs/2607.05174' },
            { name: 'DeepSeek V4 Technical Report (arXiv 2606.19348)', file: 'DeepSeek-V4-Pro-Technical-Report.pdf', vendor: 'DeepSeek', date: 'Apr 2026', url: 'https://arxiv.org/abs/2606.19348', desc: 'DeepSeek-V4: Highly Efficient Million-Token Context Intelligence — V4-Pro 1.6T-A49B / V4-Flash 284B-A13B MoE, Manifold-Constrained attention, Muon optimizer, 1M ctx, MIT. Tables 6/7: MMLU-Pro/GPQA/HLE/LiveCodeBench/Codeforces/Apex/SWE/Terminal-Bench 2.0/MCPAtlas/GDPval-AA/Toolathlon + Putnam-2025 120/120.' },
            { name: 'Solar Open 2 Technical Report (arXiv 2607.20062)', file: 'Solar-Open-2-Technical-Report_arxiv_2607.20062.pdf', vendor: 'Upstage', date: 'Jul 2026', url: 'https://arxiv.org/abs/2607.20062', desc: 'Solar Open 2 — Korean sovereign 250B-A15B MoE, hybrid attention (25% softmax GQA + 75% linear KDA/NoPE), 320 experts, 1M ctx, selective weight transfer + MOPD distillation. Table 3 English (MMLU-Pro 86.2, LiveCodeBench 92.4, SWE-Verified 70.4) + Table 4 Korean (Avg 85.4: CLIcK 90.7, Ko-GDPval 86.8). Introduces Ko-GDPval / Ko-AIME / KBank-MMLU in-house benches.' },
            { name: 'DeepSeek-V4-Flash-0731 (official release)', file: '', vendor: 'DeepSeek', date: 'Jul 2026', url: 'https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash-0731', desc: 'Official 0731 release of V4-Flash (supersedes preview), +DSpark speculative decoding, enhanced agentic. AA Intelligence Index 50 (+10 vs preview 40). Terminal-Bench 2.1 82.7, Cybergym 76.7, DeepSWE 54.4, NL2Repo 54.2, Toolathlon-Verified 70.3. reasoning_effort low/high/max, 384K rec.' },
            { name: 'AA — DeepSeek-V4-Flash-0731 scores 50 on AA Intelligence Index', file: '', vendor: 'Artificial Analysis', date: 'Jul 2026', url: 'https://artificialanalysis.ai/articles/deepseek-v4-flash-0731-scores-50-on-the-artificial-analysis-intelligence-index-10-points-above-previous-deepseek-v4-flash', desc: 'AA independent eval of DeepSeek-V4-Flash-0731: Intelligence Index 50 vs previous 40. GDPval-AA v2 Elo 1559, GPQA 91, HLE 37, SciCode 50, AA-LCR 66, Tau3-Banking 31, CritPt 17, AA-Omniscience -16. Same price/params as preview. Ingested S220.' },
            { name: 'AgentS4D (arXiv 2607.27294)', file: 'AgentS4D_arxiv_2607.27294.pdf', vendor: 'ZJUT', date: 'Jul 2026', url: 'https://arxiv.org/abs/2607.27294', desc: 'Lifecycle-wide runtime safety benchmark for LLM workspace agents. 328 risk-injected cases × 20 harness-LLM configs (4 harnesses × 5 LLMs) = 6,560 runs. Metrics ASR/cASR (lower=safer)/SHR/TCR. Overall ASR 68%. Best cASR OpenClaw-Qwen3.7-Plus 58.0; worst Codex-DeepSeek-V4-Pro 93.7. Scores harness-conditioned (registered as dataset, no per-model ingest).' },
            { name: 'GraphRareBench (arXiv 2607.24878)', file: 'GraphRareBench_arxiv_2607.24878.pdf', vendor: 'Xiamen Univ', date: 'Jul 2026', url: 'https://arxiv.org/abs/2607.24878', desc: 'Auditable graph-evidence benchmark for phenotype-driven rare-disease diagnosis. 2,365 cases, MRR metric. DeepSeek-V4-Flash only frontier LLM evaluated (prompt MRR 0.313, agent 0.718); supervised PPP ranker 0.740. github.com/GUI0609/GraphRareBench.' },
            { name: 'EvoClawBench (arXiv 2607.09711)', file: 'EvoClawBench_arxiv_2607.09711.pdf', vendor: 'SJTU / Hithink', date: 'Jun 2026', url: 'https://arxiv.org/abs/2607.09711', desc: 'Closed-loop skill-learning benchmark — can agents turn their own run evidence into reusable SKILL.md skills? 100 tasks / 502 sub-problems, BASELINE/PRESKILL/POSTSKILL modes on OpenClaw + nanobot runtimes. Authors state it is NOT a model-capability leaderboard (runtime-dominated); registered as dataset. github.com/pzy2000/EvoClawBench.' },
            { name: 'MedGemma Technical Report', file: 'MedGemma-Technical-Report-2507.05201.pdf', vendor: 'Google', date: 'Jul 2025', url: 'https://arxiv.org/abs/2507.05201' },
            { name: 'MedGemma 1.5 Technical Report', file: 'MedGemma-1.5-Technical-Report-2604.05081.pdf', vendor: 'Google', date: 'Jan 2026', url: 'https://arxiv.org/abs/2604.05081' },
            { name: 'ZEO-Med-2 (ZeroOne AI × Samsung Medical Center)', file: '', vendor: 'ZeroOne AI', date: '2026', url: 'https://huggingface.co/ZeroOneAI/ZEO-Med-2', desc: 'Korean+English medical model — 31B LoRA on Gemma-4-31B, Apache-2.0. KorMedMCQA 4-exam avg 93.95 (Doctor 97.70 / Nurse 96.36 / Pharmacist 94.69 / Dentist 87.05), MedQA-USMLE 94.82. Beats Gemma-4-31B base + Qwen3.6-27B on Korean licensing exams; 0-shot, 5-sample majority vote.' },
            { name: 'Dreamina Seedance 2.5 (ByteDance)', file: '', vendor: 'ByteDance', date: '2026', url: 'https://dreamina.capcut.com/ko-kr/seedance/seedance-2-5', desc: 'New text-to-video model — up to 30s (180s beta long-video), 50 reference inputs (R2V green-screen guidance), local video editing, 11-language. No public benchmark/Elo published yet (not on AA leaderboard).' },
            { name: 'DINOv3 (arXiv 2508.10104)', file: '', vendor: 'Meta', date: 'Aug 2025', url: 'https://arxiv.org/abs/2508.10104', desc: 'Self-supervised ViT-7B vision FM (LVD-1689M). ImageNet1k-linear 88.2, ADE20k mIoU 63.0, COCO det mAP 66.1. S223.' },
            { name: 'Olmo 3 (arXiv 2512.13961)', file: 'Olmo-3_arxiv_2512.13961.pdf', vendor: 'Ai2', date: 'Nov 2025', url: 'https://arxiv.org/abs/2512.13961', desc: 'Fully-open. Olmo 3.1 Think 32B: MATH 96.2, AIME2025 78.1, LiveCodeBench-v3 83.3, IFEval 93.8, MMLU 86.4. S223 net-new.' },
            { name: 'QuarkMed (arXiv 2508.11894)', file: 'QuarkMed_arxiv_2508.11894.pdf', vendor: 'Alibaba', date: 'Aug 2025', url: 'https://arxiv.org/abs/2508.11894', desc: 'Alibaba medical 32B. MedQA 86.02, MedMCQA 75.50, PubMedQA 79.00, CMExam 88.60, MMLU-Med 88.37. S223 net-new (medical).' },
            { name: 'Nemotron Audex (arXiv 2607.05196)', file: 'Nemotron-Audex_arxiv_2607.05196.pdf', vendor: 'NVIDIA', date: 'Jul 2026', url: 'https://arxiv.org/abs/2607.05196', desc: 'Unified audio+text 30B-A3B. AIME-2025 91.2, LiveCodeBench-v6 85.3, MMLU-Pro 78.9, GPQA-D 74.9, MMAU 75.6. S223 net-new.' },
            { name: 'KAT-Coder-V2.5 (arXiv 2607.05471)', file: 'KAT-Coder-V2.5_arxiv_2607.05471.pdf', vendor: 'Kuaishou', date: 'Jul 2026', url: 'https://arxiv.org/abs/2607.05471', desc: 'Coding agent. SWE-Bench-Pro 65.2, Terminal-Bench 2.1 60.7, SciCode 50.3. Introduces KAT-Code-Bench / KAT-Claw-Bench. S223 net-new.' },
            { name: 'Foundation-Sec-8B-Reasoning (arXiv 2601.21051)', file: 'Foundation-Sec-8B-Reasoning_arxiv_2601.21051.pdf', vendor: 'Cisco', date: 'Jan 2026', url: 'https://arxiv.org/abs/2601.21051', desc: 'Cisco cyber SLM. CTIBench-MCQA 69.1, MMLU-Security 78.2, CyberMetric-2000 84.3, SecEval 84.8. S223 net-new (cyber).' },
            { name: 'CyberPal 2.0 (arXiv 2510.14113)', file: 'CyberPal-2.0_arxiv_2510.14113.pdf', vendor: 'IBM', date: 'Jul 2026', url: 'https://arxiv.org/abs/2510.14113', desc: 'IBM cyber SLM (gpt-oss-20b base). CTIBench-MCQ 75.71, CyberMetric-2000 89.05, CISSP 86.87. S223 net-new (cyber).' },
            { name: 'IQuest-Coder-V1 40B (arXiv 2603.16733)', file: 'IQuest-Coder-V1_arxiv_2603.16733.pdf', vendor: 'IQuest', date: 'Mar 2026', url: 'https://arxiv.org/abs/2603.16733', desc: '40B code LLM. SWE-Verified 76.2, LiveCodeBench-v6 81.1, HumanEval 97.6, Terminal-Bench 52.5. S223 net-new (coding).' },
            { name: 'Mellum 2 (arXiv 2605.31268)', file: 'Mellum-2_arxiv_2605.31268.pdf', vendor: 'JetBrains', date: 'May 2026', url: 'https://arxiv.org/abs/2605.31268', desc: 'JetBrains 12B-A2.5B code MoE. HumanEval 41.5, MBPP 62.4, MMLU 70.9, MMLU-Pro 59.3. S223 net-new (coding).' },
            { name: 'Phoenix-VL 1.5 Medium (arXiv 2605.10391)', file: 'Phoenix-VL-1.5-Medium_arxiv_2605.10391.pdf', vendor: 'HTX×Mistral', date: 'May 2026', url: 'https://arxiv.org/abs/2605.10391', desc: 'Singapore sovereign VLM 123B. MMMU 60.78, MMLU 83.48, GPQA-D 59.09, DocVQA 93.05. Intro SG-Knowledge-Eval. S223 net-new.' },
            { name: 'Mach-Mind-4-Flash (arXiv 2607.09375)', file: 'Mach-Mind-4-Flash_arxiv_2607.09375.pdf', vendor: 'Li Auto', date: 'Jul 2026', url: 'https://arxiv.org/abs/2607.09375', desc: 'Li Auto 35B-A3B agentic MoE. AIME-2026 92.70, IFBench 82.82, BFCL-v4 75.80, BrowseComp-zh 72.31. S223 net-new.' },
            { name: 'Jupiter-N 120B (arXiv 2604.17429)', file: 'Jupiter-N_arxiv_2604.17429.pdf', vendor: 'Locai', date: 'Apr 2026', url: 'https://arxiv.org/abs/2604.17429', desc: 'Locai post-trained Nemotron 3 Super 120B-A12B. IFEval 90.20, IFBench 73.8, GSM8K 94.01, TerminalBench2 52.7. S223 net-new.' },
            { name: 'Covenant-72B (arXiv 2603.08163)', file: 'Covenant-72B_arxiv_2603.08163.pdf', vendor: 'Covenant AI', date: 'Mar 2026', url: 'https://arxiv.org/abs/2603.08163', desc: 'Trustless-internet-trained 72B LLM. MMLU 67.4, GSM8K 63.9, MATH 26.3, MMLU-Pro 40.9. S223 net-new.' },
            { name: 'Kwai Keye-VL 2.0 (arXiv 2606.10651)', file: '', vendor: 'Kuaishou', date: 'Jun 2026', url: 'https://arxiv.org/abs/2606.10651', desc: 'Kuaishou video VLM 30B-A3B. Video-MME 78.3, Video-MMMU 80.0, LongVideoBench 74.1. S223 net-new (VLM).' },
            { name: 'Llamion 14B (arXiv 2605.25676)', file: 'Llamion_arxiv_2605.25676.pdf', vendor: 'VAIV', date: 'May 2026', url: 'https://arxiv.org/abs/2605.25676', desc: 'Korean 14B (Orion-14B→Llama-arch via KEPT). MMLU 69.40, KoMMLU 66.87, GSM8K 44.70. S223 net-new (Korean).' },
            { name: 'Hebatron (arXiv 2605.11255)', file: 'Hebatron_arxiv_2605.11255.pdf', vendor: 'PwC', date: 'Apr 2026', url: 'https://arxiv.org/abs/2605.11255', desc: 'Hebrew MoE 30B-A3B (from Nemotron-3-Nano). Hebrew-avg 73.8, English GSM8K 83.8. Intro Hebrew IFEval. S223 net-new.' },
            { name: 'Claude Opus 4.7 System Card', file: 'Claude Opus 4.7 System Card.pdf', vendor: 'Anthropic', date: 'Apr 2026', url: 'https://www.anthropic.com/research' },
            { name: 'Claude Opus 4.6 System Card', file: 'Claude Opus 4.6 System Card 02-05.pdf', vendor: 'Anthropic', date: 'Feb 2026', url: 'https://www.anthropic.com/research' },
            { name: 'Claude Mythos Preview System Card', file: 'Claude Mythos Preview System Card.pdf', vendor: 'Anthropic', date: 'Apr 2026', url: 'https://www.anthropic.com/research' },
            { name: 'GPT-5.4 Thinking System Card', file: 'gpt-5-4-thinking.pdf', vendor: 'OpenAI', date: 'Mar 2026', url: 'https://openai.com/index/introducing-gpt-5-4/' },
            { name: 'GPT-5.3-Codex System Card', file: 'GPT-5-3-Codex-System-Card-02.pdf', vendor: 'OpenAI', date: 'Feb 2026', url: 'https://openai.com/index/introducing-gpt-5-3-codex/' },
            { name: 'Gemini 3 Pro Model Card', file: 'Gemini-3-Pro-Model-Card.pdf', vendor: 'Google', date: 'Nov 2025', url: 'https://deepmind.google/models/gemini-3-pro/' },
            { name: 'Gemini 3.5 Flash Model Card', file: 'Gemini-3-5-Flash-Model-Card.pdf', vendor: 'Google', date: 'May 2026', url: 'https://deepmind.google/models/model-cards/gemini-3-5-flash/' },
            { name: 'Gemini Omni Flash Model Card', file: 'Gemini-Omni-Flash-Model-Card.pdf', vendor: 'Google', date: 'May 2026', url: 'https://deepmind.google/models/model-cards/gemini-omni-flash/' },
            { name: 'Kimi K2.5 Technical Report', file: '2602.02276v1.pdf', vendor: 'Moonshot AI', date: 'Feb 2026', url: 'https://arxiv.org/abs/2602.02276' },
            { name: 'Kimi K2.5 Safety Evaluation', file: '2604.03121v1.pdf', vendor: 'Constellation', date: 'Apr 2026', url: 'https://arxiv.org/abs/2604.03121' },
            { name: 'GLM-5: Vibe Coding to Agentic Engineering', file: '2602.15763v2.pdf', vendor: 'Zhipu AI', date: 'Feb 2026', url: 'https://arxiv.org/abs/2602.15763' },
            { name: 'ERNIE 5.0 Technical Report', file: '2602.04705v1.pdf', vendor: 'Baidu', date: 'Feb 2026', url: 'https://arxiv.org/abs/2602.04705' },
            { name: 'EXAONE 4.5 Technical Report', file: '2604.08644v1.pdf', vendor: 'LG AI Research', date: 'Apr 2026', url: 'https://arxiv.org/abs/2604.08644' },
            { name: 'Solar Open Technical Report', file: '2601.07022v1.pdf', vendor: 'Upstage', date: 'Jan 2026', url: 'https://arxiv.org/abs/2601.07022' },
            { name: 'A.X K1 Technical Report', file: '2601.09200v5.pdf', vendor: 'SK Telecom', date: 'Feb 2026', url: 'https://arxiv.org/abs/2601.09200' },
            { name: 'Mi:dm K 2.5 Pro', file: '2603.18788v2.pdf', vendor: 'KT', date: 'Mar 2026', url: 'https://arxiv.org/abs/2603.18788' },
            { name: 'Gemma 4/Phi-4/Qwen3 MoE Comparison', file: '2604.07035v1.pdf', vendor: 'RPI', date: 'Apr 2026', url: 'https://arxiv.org/abs/2604.07035' },
            { name: 'Med-Gemini — Capabilities of Gemini Models in Medicine', file: 'med-gemini-2404.18416.pdf', vendor: 'Google DeepMind', date: 'Apr 2024', url: 'https://arxiv.org/abs/2404.18416' },
            { name: 'Med-PaLM 2 — Towards Expert-Level Medical QA', file: 'med-palm-2-2305.09617.pdf', vendor: 'Google', date: 'May 2023', url: 'https://arxiv.org/abs/2305.09617' },
            { name: 'BioMistral — Open-Source Biomedical LLMs', file: 'biomistral-2402.10373.pdf', vendor: 'Avignon Univ', date: 'Feb 2024', url: 'https://arxiv.org/abs/2402.10373' },
            { name: 'MedSAM — Segment Anything in Medical Images', file: 'medsam-paper.pdf', vendor: 'Bowang Lab (UoT)', date: 'Jan 2024', url: 'https://github.com/bowang-lab/MedSAM' },
            { name: 'Virchow2 — Pathology Foundation Model', file: 'virchow2-2408.00738.pdf', vendor: 'Paige AI + MSK', date: 'Aug 2024', url: 'https://arxiv.org/abs/2408.00738' },
            { name: 'Prov-GigaPath — Whole-Slide Pathology FM (Nature)', file: 'prov-gigapath-nature.pdf', vendor: 'Microsoft + Providence', date: 'May 2024', url: 'https://www.nature.com/articles/s41586-024-07441-w' },
            { name: 'RETFound — Retinal Foundation Model (Nature)', file: 'retfound-nature.pdf', vendor: 'Moorfields + UCL', date: 'Sep 2023', url: 'https://www.nature.com/articles/s41586-023-06555-x' },
            { name: 'RadFM — Radiology Foundation Model (Nat. Comm.)', file: 'radfm-2025.pdf', vendor: 'Shanghai AI Lab', date: 'Aug 2025', url: 'https://www.nature.com/articles/s41467-025-62385-7' },
            { name: 'Polaris — Safety-focused LLM Constellation for Healthcare', file: 'polaris-2403.13313.pdf', vendor: 'Hippocratic AI', date: 'Mar 2024', url: 'https://arxiv.org/abs/2403.13313' },
            { name: 'Llama-3-Meditron Open-Weight Medical LLM Suite', file: 'meditron3-llama3.pdf', vendor: 'OpenMeditron (EPFL+Yale)', date: 'Dec 2024', url: 'https://openreview.net/pdf?id=ZcD35zKujO' },
            { name: 'Towards Building Multilingual Language Model for Medicine (MMedLM)', file: 'mmedlm-2402.13963.pdf', vendor: 'MAGIC-AI4Med (SJTU)', date: 'Sep 2024', url: 'https://arxiv.org/html/2402.13963v4' },
            { name: 'Med-Flamingo — Multimodal Medical Few-shot Learner', file: 'med-flamingo-2307.15189.pdf', vendor: 'Stanford + Hospital Italiano', date: 'Jul 2023', url: 'https://arxiv.org/abs/2307.15189' },
            { name: 'MedDr — Diagnosis-Guided Bootstrapping VLM', file: 'meddr-2404.15127.pdf', vendor: 'SmartLab HKUST', date: 'Apr 2024', url: 'https://arxiv.org/html/2404.15127v1/' },
            { name: 'BiomedGPT — Generalist Biomedical Vision-Language FM', file: 'biomedgpt-pmc.pdf', vendor: 'Lehigh + IBM', date: 'Aug 2024', url: 'https://pubmed.ncbi.nlm.nih.gov/39112796/' },
            { name: 'EchoCLIP — Vision-Language FM for Echocardiogram (Nature Med)', file: 'echoclip-nature-med.pdf', vendor: 'Cedars-Sinai', date: 'May 2024', url: 'https://www.nature.com/articles/s41591-024-02959-y' },
            { name: 'Echo-Vision-FM (Nature Comm.)', file: 'echo-vision-fm.pdf', vendor: 'Cedars-Sinai', date: 'Aug 2025', url: 'https://www.nature.com/articles/s41467-025-66340-4' },
            { name: 'PanDerm — Multimodal Vision FM for Clinical Dermatology (Nature Med)', file: 'panderm-nature-med.pdf', vendor: 'Monash University', date: 'Jun 2025', url: 'https://www.nature.com/articles/s41591-025-03747-y' },
            { name: 'AlphaFold 3 — Biomolecular Interactions (Nature)', file: 'alphafold-3-nature.pdf', vendor: 'Google DeepMind + Isomorphic Labs', date: 'May 2024', url: 'https://www.nature.com/articles/s41586-024-07487-w' },
            { name: 'GatorTron — Clinical NLP LLM (medRxiv)', file: 'gatortron-2022.pdf', vendor: 'Univ Florida + NVIDIA', date: 'Feb 2022', url: 'https://www.medrxiv.org/content/10.1101/2022.02.27.22271257v2.full' },
            { name: 'WMDP Benchmark — Hazardous Knowledge + Unlearning', file: 'wmdp-2403.03218.pdf', vendor: 'Center for AI Safety', date: 'Mar 2024', url: 'https://arxiv.org/abs/2403.03218' },
            { name: 'BioLP-bench — Biological Lab Protocol Errors (bioRxiv)', file: 'biolp-bench-2024.pdf', vendor: 'SecureBio + UK AISI', date: 'Aug 2024', url: 'https://www.biorxiv.org/content/10.1101/2024.08.21.608694v3.full' },
            { name: 'MedSafetyBench (NeurIPS 2024)', file: 'medsafetybench-2403.03744.pdf', vendor: 'NeurIPS 2024', date: 'Mar 2024', url: 'https://arxiv.org/abs/2403.03744' },
            { name: 'MedHallu — Medical Hallucination Detection', file: 'medhallu-2502.14302.pdf', vendor: 'MIT Media Lab', date: 'Feb 2025', url: 'https://arxiv.org/html/2502.14302v1' },
            { name: 'CSEDB — Clinical Safety/Effectiveness Dual-Track (Nature npj)', file: 'csedb-nature-npj-2025.pdf', vendor: 'Nature npj Digital Medicine', date: 'Jul 2025', url: 'https://www.nature.com/articles/s41746-025-02277-8' },
            { name: 'ReXrank — Public Leaderboard for Radiology Report Generation', file: 'rexrank-2411.15122.pdf', vendor: 'Harvard MGB', date: 'Nov 2024', url: 'https://arxiv.org/abs/2411.15122' },
            { name: 'AfriMed-QA — Pan-African Medical QA (ACL 2025)', file: 'afrimed-qa-2411.15640.pdf', vendor: 'Google Research + UCT', date: 'Nov 2024', url: 'https://arxiv.org/abs/2411.15640' },
            { name: 'BiMediX — Bilingual Medical MoE (MBZUAI)', file: 'bimedix-2402.13253.pdf', vendor: 'MBZUAI Oryx', date: 'Feb 2024', url: 'https://arxiv.org/html/2402.13253v1' },
            { name: 'MedAraBench — Arabic Medical QA (24,883 MCQs)', file: 'medarabench-2602.01714.pdf', vendor: 'MBZUAI', date: 'Feb 2026', url: 'https://arxiv.org/html/2602.01714v1' },
            { name: 'JMedLoRA — Japanese Medical LoRA Adaptation', file: 'jmedlora-2310.10083.pdf', vendor: 'Univ Tokyo Hospital', date: 'Oct 2023', url: 'https://arxiv.org/html/2310.10083' },
            { name: 'Aignostics × Mayo Pathology FM', file: 'aignostics-mayo-2501.05409.pdf', vendor: 'Aignostics + Mayo', date: 'Jan 2025', url: 'https://arxiv.org/html/2501.05409v1' },
            { name: 'Apollo — Lightweight Multilingual Medical LLM', file: 'apollo-2403.03640.pdf', vendor: 'FreedomIntelligence (CUHK)', date: 'Mar 2024', url: 'https://arxiv.org/abs/2403.03640' },
            { name: 'MedXpertQA — Expert-Level Medical Reasoning', file: 'medxpertqa-2501.18362.pdf', vendor: 'arXiv', date: 'Jan 2025', url: 'https://arxiv.org/abs/2501.18362' },
            { name: 'MIMIC-Sepsis Benchmark (arXiv 2510)', file: 'mimic-sepsis-2510.24500.pdf', vendor: 'MIT LCP', date: 'Oct 2025', url: 'https://arxiv.org/html/2510.24500v1' },
            { name: 'ChemFM — 3B Chemistry FM (Nature Comm. Chem.)', file: 'chemfm-nature-comm-chem.pdf', vendor: 'UC San Diego', date: 'May 2025', url: 'https://www.nature.com/articles/s42004-025-01793-8' },
            { name: 'TamGen — Target-Aware Molecule Generation (Nature Comm.)', file: 'tamgen-nature-comm.pdf', vendor: 'Microsoft Research Asia', date: 'Oct 2024', url: 'https://www.nature.com/articles/s41467-024-53632-4' },
            { name: 'Prov-GigaPath — Whole-Slide Pathology FM (Nature)', file: 'prov-gigapath-nature.pdf', vendor: 'Microsoft + Providence', date: 'May 2024', url: 'https://www.nature.com/articles/s41586-024-07441-w' },
            { name: 'Pathology FM Clinical Benchmarking (PMC)', file: 'pathology-fm-bench-pmc.pdf', vendor: 'PMC', date: 'Apr 2025', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12003829/' },
            { name: 'World Model for Robot Learning — Comprehensive Survey', file: 'world_model_robot_survey_2605.00080.pdf', vendor: 'NTU + Berkeley + Stanford et al', date: 'Apr 2026', url: 'https://arxiv.org/abs/2605.00080' },
            { name: 'Qwen-VLA — Unified Vision-Language-Action Model', file: 'qwen_vla_2605.30280.pdf', vendor: 'Alibaba Qwen Team', date: 'May 2026', url: 'https://arxiv.org/abs/2605.30280' },
            { name: 'Cosmos 3 — Omnimodal World Models for Physical AI', file: 'cosmos3_technical_report.pdf', vendor: 'NVIDIA', date: 'Jun 2026', url: 'https://research.nvidia.com/labs/cosmos-lab/cosmos3/technical-report.pdf' },
            { name: 'Microsoft MAI: Hill-Climbing Machine + 7 New Models', file: '', vendor: 'Microsoft AI', date: 'Jun 2026', url: 'https://microsoft.ai/news/building-a-hillclimbing-machine-launching-seven-new-mai-models/' },
            { name: 'Microsoft MAI-Cyber-1-Flash — Model Card (inside MDASH)', file: 'mai_cyber1_flash_model_card.pdf', vendor: 'Microsoft AI', date: 'Jul 2026', url: 'https://microsoft.ai/news/introducing-mai-cyber-1-flash-inside-mdash/' },
            { name: 'Microsoft MAI-Thinking-1 — Technical Report (109p)', file: 'mai_thinking_1_tech_report.pdf', vendor: 'Microsoft AI', date: 'Mar 2026', url: 'https://microsoft.ai/pdf/mai-thinking-1.pdf' },
            { name: 'Google DeepMind — Introducing Gemini 3.5 Flash Cyber', file: '', vendor: 'Google DeepMind', date: 'Jul 2026', url: 'https://deepmind.google/blog/introducing-gemini-3-5-flash-cyber/' },
            { name: 'Kakao Kanana 2 SLM (1.3B/3B) — Tech Blog', file: '', vendor: 'Kakao', date: 'Jul 2026', url: 'https://tech.kakao.com/posts/826' },
            { name: 'CXRMate-2 — Chest X-ray Radiology Report Generation', file: 'cxrmate2_arxiv_2604_18967.pdf', vendor: 'CSIRO AEHRC', date: 'May 2026', url: 'https://arxiv.org/abs/2604.18967' },
            { name: 'SKT A.X K2 (688B-A33B MoE) — Technical Report', file: 'axk2_tech_report.pdf', vendor: 'SK Telecom', date: 'Jul 2026', url: 'https://huggingface.co/skt/A.X-K2' },
            { name: 'LG K-EXAONE 2.0 (750B-A37B MoE) — Technical Report', file: 'k_exaone_2_0_tech_report.pdf', vendor: 'LG AI Research', date: 'Jul 2026', url: 'https://huggingface.co/LGAI-EXAONE/K-EXAONE-2.0-750B-A37B' },
            { name: 'SKT A.X K2 ALM (Audio Language Model) — Technical Report', file: 'axk2_alm_tech_report.pdf', vendor: 'SK Telecom', date: 'Jul 2026', url: 'https://huggingface.co/skt/A.X-K2-ALM' },
            { name: 'KRAFTON A.X K2 Raon-Speech 21B-A3B (bilingual speech LM)', file: '', vendor: 'KRAFTON', date: 'Jul 2026', url: 'https://huggingface.co/KRAFTON/A.X-K2-Raon-Speech-21B-A3B' },
            { name: 'Spacer: Towards Engineered Scientific Inspiration', file: 'spacer_2508.17661.pdf', vendor: 'Asteromorph', date: 'Aug 2025', url: 'https://arxiv.org/abs/2508.17661' },
            { name: 'The AI Scientist: End-to-End AI Research (Nature)', file: 'nature_10265_5.pdf', vendor: 'Sakana AI + Oxford + UBC + Vector', date: 'Mar 2026', url: 'https://www.nature.com/articles/s41586-026-10265-5' },
            { name: 'OpenAI GPT-Rosalind: Life Sciences Capabilities Update', file: '', vendor: 'OpenAI', date: 'Jun 2026', url: 'https://openai.com/index/introducing-new-capabilities-to-gpt-rosalind/' },
            { name: 'Google Gemma 4 12B: Encoder-Free Multimodal', file: '', vendor: 'Google', date: 'Jun 2026', url: 'https://huggingface.co/google/gemma-4-12B' },
            { name: 'AutoMedBench — Medical Auto-Research Agents', file: 'arxiv_2606_01961.pdf', vendor: 'UCSC + NVIDIA', date: 'Jun 2026', url: 'https://arxiv.org/abs/2606.01961' },
            { name: 'K-BrowseComp — Korean Web Browsing Agent Benchmark', file: 'arxiv_2606_02404.pdf', vendor: 'Chung-Ang + KAIST + SNU + NAVER + CMU', date: 'Jun 2026', url: 'https://arxiv.org/abs/2606.02404' },
            { name: 'NVIDIA Nemotron 3 Ultra 550B-A55B — AA Profile', file: '', vendor: 'NVIDIA', date: 'Jun 2026', url: 'https://artificialanalysis.ai/models/nvidia-nemotron-3-ultra-550b-a55b' },
            { name: 'ITBench-AA — IBM Research + AA Kubernetes SRE Eval', file: '', vendor: 'IBM Research + AA', date: 'Jun 2026', url: 'https://artificialanalysis.ai/evaluations/itbench-aa' },
            { name: 'SMAC-Talk — StarCraft Multi-Agent NL Extension', file: 'arxiv_2606_04202.pdf', vendor: 'U Victoria (Sol+Najjaran)', date: 'Jun 2026', url: 'https://arxiv.org/abs/2606.04202' },
            { name: 'ErrorQuake-10K — LLM Error Severity Distributions', file: 'arxiv_2606_05170.pdf', vendor: 'Jason Z Wang', date: 'Jun 2026', url: 'https://arxiv.org/abs/2606.05170' },
            { name: 'The Evaluation Blind Spot — Stereological Theory of Benchmark Coverage', file: 'arxiv_2606_05169.pdf', vendor: 'Jason Z Wang', date: 'Jun 2026', url: 'https://arxiv.org/abs/2606.05169' },
            { name: 'Opper AI Roundtable Stats — Agreement-Based Eval', file: '', vendor: 'Opper AI', date: 'Jun 2026', url: 'https://opper.ai/ai-roundtable/stats' },
            { name: 'Google Gemma 4 QAT Models — Mobile/Laptop Quantization-Aware Training', file: '', vendor: 'Google', date: 'Jun 2026', url: 'https://blog.google/innovation-and-ai/technology/developers-tools/quantization-aware-training-gemma-4/' },
            { name: 'China Mobile JT 35B Flash — AA Profile (AAII 36 #1/131)', file: '', vendor: 'China Mobile', date: 'May 2026', url: 'https://artificialanalysis.ai/models/jt-35b-flash' }
        ];

        pdfDocs.forEach(function(doc) {
            var row = document.createElement('div');
            row.className = 'py-2.5 border-b border-gray-800 last:border-b-0';

            var top = document.createElement('div');
            top.className = 'flex items-baseline justify-between gap-3';

            var titleEl = doc.url
                ? (function() { var a = document.createElement('a'); a.href = doc.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.className = 'font-semibold text-sm text-gray-200 hover:text-blue-400 transition'; a.textContent = doc.name; return a; })()
                : (function() { var s = document.createElement('span'); s.className = 'font-semibold text-sm text-gray-200'; s.textContent = doc.name; return s; })();
            top.appendChild(titleEl);

            var meta = document.createElement('span');
            meta.className = 'text-xs text-gray-500 whitespace-nowrap';
            meta.textContent = doc.vendor + ' · ' + doc.date;
            top.appendChild(meta);
            row.appendChild(top);

            pdfsContainer.appendChild(row);
        });

        var sites = [
            { name: 'Mistral AI News', url: 'https://mistral.ai/news', desc: 'Full Mistral lineup: Large 3, Small 4, Magistral 1.2 (reasoning), Devstral 2 (code agents, SWE-Verified 72.2%), Codestral 25.08, Pixtral Large, Voxtral TTS, Ministral 3 family' },
            { name: 'Mistral docs', url: 'https://docs.mistral.ai/models/overview', desc: 'Authoritative Mistral model registry — all current models with version codes (v25.06/25.08/25.09/25.12/26.03)' },
            { name: 'MedGemma — Health AI Foundations', url: 'https://developers.google.com/health-ai-developer-foundations/medgemma', desc: 'Google open medical LLM family. 27B text/multimodal + 4B 1.5. MedQA, MedMCQA, EHRQA leadership.' },
            { name: 'TII Falcon LLM', url: 'https://falconllm.tii.ae/', desc: 'UAE TII frontier models. Falcon-H1 Arabic 34B (Jan 2026, Mamba-Transformer), Falcon Perception 600M (Mar 2026 multimodal)' },
            { name: 'Sakana AI', url: 'https://sakana.ai/', desc: 'Japan-focused frontier models. Namazu series (Mar 2026 alpha), evolutionary model merge research' },
            { name: 'SEA-LION (AI Singapore)', url: 'https://sea-lion.ai/', desc: 'Southeast Asian multilingual models. v4 family (Mar 2026): Apertus-SEA-LION 8B, Gemma-SEA-LION 4B-VL, SEA-Guard safety' },
            { name: 'OpenAI Deployment Safety Hub', url: 'https://deploymentsafety.openai.com', desc: 'Canonical OpenAI system cards — GPT-5.5, GPT-5.4 Thinking, safety + cyber + bio evals' },
            { name: 'HuggingFace — DeepSeek V4', url: 'https://huggingface.co/collections/deepseek-ai/deepseek-v4', desc: 'DeepSeek V4 Pro / Flash preview models, 1T/49B MoE, 1M context, MIT license' },
            { name: 'Irregular Publications', url: 'https://www.irregular.com/publications', desc: 'External cyber security evals for frontier models (GPT-5.5, GPT-5.4-Thinking, Claude Sonnet 4.5 etc)' },
            { name: 'Kimi K2.6 Blog', url: 'https://www.kimi.com/blog/kimi-k2-6', desc: 'Moonshot AI Kimi K2.6 native multimodal launch coverage' },
            { name: 'Kimi Platform (API docs)', url: 'https://platform.kimi.ai/docs/guide/kimi-k2-6-quickstart', desc: 'Kimi K2.6 API — 256K context, OpenAI-compatible' },
            { name: 'Qwen3.6 — HuggingFace', url: 'https://huggingface.co/Qwen/Qwen3.6-27B', desc: 'Qwen3.6-27B dense + Qwen3.6-35B-A3B MoE model cards' },
            { name: 'LLM Stats — Model Updates', url: 'https://llm-stats.com/llm-updates', desc: 'Daily frontier model release feed (newest first)' },
            { name: 'LLM Stats', url: 'https://llm-stats.com', desc: 'GPQA, SWE-bench, AIME, HLE, ARC-AGI-2, MMLU-Pro. Site composite indices (LLM-Stats Intelligence/Reasoning/Coding/Agentic) tracked for top-15 frontier models — 5th cross-cutting aggregator alongside AAII·ECI.' },
            { name: 'LLM-Of-China-Comparison (GitHub)', url: 'https://github.com/happypaul2139-svg/LLM-Of-China-Comparison', desc: '6 frontier 중국 LLM 비교 (Kimi K2.6 / MiniMax M2.7 / MiMo v2.5-Pro / GLM 5.1 / DeepSeek V4-Pro / Qwen3.6-Plus) on 5 practical scenarios — Long Doc / Code / Professional Writing / Data Analysis / Research & Planning. Composite leaderboard 0.8 effect + 0.1 cost + 0.1 speed.' },
            // ---- 2026-06-21 reference audit (S136-S140) — per-benchmark leaderboards on llm-stats ----
            { name: 'llm-stats RULER (long-context)', url: 'https://llm-stats.com/benchmarks/ruler', desc: 'RULER 128K Top 5: Jamba-1.5-large 0.951 / Gemini 1.5 Pro 0.944 / Nemotron 3 Super 0.917 / Opus 4.6 0.911 / GPT-4 0.812.' },
            { name: 'llm-stats LongBench v2', url: 'https://llm-stats.com/benchmarks/longbench-v2', desc: 'LongBench v2 long-context QA model rankings.' },
            { name: 'llm-stats MMLongBench-Doc', url: 'https://llm-stats.com/benchmarks/mmlongbench-doc', desc: 'Multimodal long-context document QA leaderboard.' },
            { name: 'llm-stats MRCR v2 (128K-256K)', url: 'https://llm-stats.com/benchmarks/mrcr-v2', desc: 'Multi-Round Coref Resolution v2 8-needle leaderboard (Anthropic / OpenAI / Google shared standard).' },
            { name: 'llm-stats IMO-AnswerBench', url: 'https://llm-stats.com/benchmarks/imo-answerbench', desc: 'IMO-AnswerBench: Nemotron-3-Ultra 92.3 / GLM-5.2 91.0 / Qwen3.7-Max 90.0 / DeepSeek-V4-Pro 89.8.' },
            { name: 'llm-stats USAMO 2026', url: 'https://llm-stats.com/benchmarks/usamo-2026', desc: 'USAMO 2026 model leaderboard (cross-source with matharena.ai/usamo).' },
            { name: 'llm-stats CyberSecEval 4', url: 'https://llm-stats.com/benchmarks/cyberseceval-4', desc: 'Meta Purple Llama CyberSecEval 4 (CyberSOCEval + AutoPatchBench) cross-model ranking.' },
            // ---- AA canonical leaderboards (T2I / T2V / I2V / TTS / Transcribe / S2S) ----
            { name: 'AA Text-to-Image Arena', url: 'https://artificialanalysis.ai/text-to-image', desc: 'Top Jun 2026: GPT Image 2 (1340), GPT Image 1.5 (1266), HiDream-O1-Image-1.5 (1265), Nano Banana 2 (1255).' },
            { name: 'AA Text-to-Video Arena', url: 'https://artificialanalysis.ai/video/leaderboard/text-to-video', desc: 'With-audio arena (2026-08-01, 27 models): Gemini Omni Flash 1245 #1, MiniMax H3 1242, Dreamina Seedance 2.0 720p 1225, Wan2.7-260612 1163, HappyHorse-1.1 1151, Kling 3.0 1080p Pro 1113, SkyReels V4 1109, Veo 3.1 1098. → aa_t2v_arena_elo_with_audio (Video Gen tab).' },
            { name: 'AA Image-to-Video Arena', url: 'https://artificialanalysis.ai/video/leaderboard/image-to-video', desc: 'Top: Seedance 2.0 720p (1194), Grok Imagine Video 1.5 (1113), Wan 2.7 (1091), Veo 3.1 (1089).' },
            { name: 'AA TTS Arena (selected-voice)', url: 'https://artificialanalysis.ai/text-to-speech/leaderboard/selected-voice', desc: 'Top: Fun-Realtime-TTS 1224, Gemini 3.1 Flash TTS 1222, Inworld Realtime TTS-2 1212, Cartesia Sonic 3.5 1203.' },
            { name: 'AA Speech-to-Speech', url: 'https://artificialanalysis.ai/speech-to-speech', desc: 'S2S leaderboard — GPT-Realtime-2, StepAudio 2.5 Realtime, Fun-Realtime-Audiochat.' },
            { name: 'AA MiniCPM5-1B 1B SOTA article', url: 'https://artificialanalysis.ai/articles/minicpm5-1b-the-leading-1b-open-weights-model', desc: 'MiniCPM5-1B at AAII v4.1 = 17.9 leads 1B open-weights tier (+7.4 vs next).' },
            // ---- S136-S140 model card / vendor blog pages ----
            { name: 'Apple Foundation Models 3 (Jun 8 2026)', url: 'https://machinelearning.apple.com/research/introducing-third-generation-of-apple-foundation-models', desc: 'Official Apple ML Research blog — AFM 3 Core 3B + AFM 3 Core Advanced 20B-sparse + AFM 3 PCC server. "AFM 3" naming replaces anticipated "Foundation 4". S327b: human side-by-side vs 2025 predecessors by locale (Fig 3), image understanding (Fig 4), dictation 7 dimensions (Fig 5), TTS MOS (Table 1) ingested; AFM 3 Cloud Pro added.' },
            { name: 'Microsoft Phi-4-reasoning-vision-15B (Mar 4 2026)', url: 'https://www.microsoft.com/en-us/research/blog/phi-4-reasoning-vision-and-the-lessons-of-training-a-multimodal-reasoning-model/', desc: '15B MIT reasoning + vision multimodal. AI2D 84.8, ScreenSpot-v2, ChartQAPro.' },
            { name: 'Google FunctionGemma 270M', url: 'https://blog.google/innovation-and-ai/technology/developers-tools/functiongemma/', desc: '270M function-calling specialist. 85% Mobile Actions post fine-tune.' },
            { name: 'Voyage Multimodal 3.5 (Jan 15 2026)', url: 'https://blog.voyageai.com/2026/01/15/voyage-multimodal-3-5/', desc: 'Voyage AI multimodal embedding model — joint text+image semantic search.' },
            { name: 'Qwen3-Embedding family', url: 'https://qwenlm.github.io/blog/qwen3-embedding/', desc: 'Qwen3-Embedding 0.6B / 4B / 8B + Reranker. 8B leads MTEB v2 English at 75.22 (vendor self-report).' },
            { name: 'OpenAI GPT-Realtime-2 (May 8 2026)', url: 'https://openai.com/index/introducing-gpt-realtime/', desc: 'Speech-to-speech realtime API. Also covers GPT-Realtime-Whisper STT variant.' },
            { name: 'Marktechpost — Qwen RobotSuite', url: 'https://www.marktechpost.com/2026/06/16/meet-qwen-robotsuite-three-embodied-ai-models-for-vla-manipulation-video-world-modeling-and-navigation/', desc: 'Qwen RobotSuite trio (RobotManip / RobotWorld / RobotNav) coverage — used as recovery source when qwen.ai blog returned JS-only empty page.' },
            { name: 'UK AISI — Autonomous cyber capability pace', url: 'https://www.aisi.gov.uk/blog/how-fast-is-autonomous-ai-cyber-capability-advancing', desc: 'AISI Cyber Time Horizon @80% reliability metric. Doubling-rate analysis of frontier cyber autonomy.' },
            // ---- AI4S leaderboards (math / formal proof) ----
            { name: 'MathArena', url: 'https://matharena.ai/', desc: 'AI4S Math · ETH Zurich SRI Lab — uncontaminated AIME/HMMT/USAMO/BrUMO live leaderboard, 4 runs per model, cost reported.' },
            { name: 'MiniF2F GitHub', url: 'https://github.com/openai/miniF2F', desc: 'AI4S Math — formal-proof benchmark across Lean/Isabelle/Metamath/HOL Light (244 olympiad-level statements).' },
            { name: 'PutnamBench GitHub', url: 'https://github.com/trishullab/PutnamBench', desc: 'AI4S Math — Putnam competition formalization benchmark across Lean 4, Coq, Isabelle (NeurIPS 2024 D&B).' },
            { name: 'OlympiadBench GitHub', url: 'https://github.com/OpenBMB/OlympiadBench', desc: 'AI4S Math+Physics — bilingual EN/CN olympiad-level multimodal reasoning (8,476 problems, ACL 2024).' },
            { name: 'IMO-Bench (DeepMind ProofBench)', url: 'https://imobench.github.io/', desc: 'AI4S Math — IMO-level proof + answer benchmark with ProofAutoGrader. Gemini Deep Think 89% Basic / 65.7% Advanced.' },
            { name: 'OlympicArena', url: 'https://gair-nlp.github.io/OlympicArena/', desc: 'AI4S — 11,163 problems × 7 disciplines (Math/Physics/Chem/Bio/Geo/Astro/CS); image+text.' },
            // ---- AI4S leaderboards (materials / chemistry) ----
            { name: 'Matbench Discovery', url: 'https://matbench-discovery.materialsproject.org/', desc: 'AI4S Materials — live leaderboard for ML interatomic potentials and crystal stability prediction (F1, DAF, kappa).' },
            { name: 'Matbench v0.1', url: 'https://matbench.materialsproject.org/', desc: 'AI4S Materials — 13-task supervised property prediction benchmark.' },
            { name: 'Open Catalyst Project Leaderboard', url: 'https://opencatalystproject.org/leaderboard.html', desc: 'AI4S Materials/Chemistry — OC20/OC22/ODAC23/OMat24/OMol25 evaluation server. EquiformerV2 leads.' },
            { name: 'FAIR Chemistry (Meta)', url: 'https://fair-chem.github.io/', desc: 'AI4S Chemistry — Meta FAIR datasets and baselines for catalysis & molecular ML (UMA models).' },
            { name: 'GuacaMol', url: 'https://github.com/BenevolentAI/guacamol', desc: 'AI4S Chemistry — de novo molecular design benchmark (5 distribution-learning + 20 goal-directed).' },
            { name: 'MoleculeNet', url: 'https://moleculenet.org/', desc: 'AI4S Chemistry — 17-task molecular ML benchmark (QM/physchem/biophys/physiology).' },
            { name: 'Open Reaction Database', url: 'https://open-reaction-database.org/', desc: 'AI4S Chemistry — open repository of organic reaction data for ML training.' },
            // ---- AI4S leaderboards (bio / protein) ----
            { name: 'CASP Prediction Center', url: 'https://predictioncenter.org/', desc: 'AI4S Bio — Critical Assessment of Structure Prediction (CASP15/16); GDT-TS/lDDT/TM-score/DockQ.' },
            { name: 'ProteinGym', url: 'https://proteingym.org/benchmarks', desc: 'AI4S Bio — protein fitness prediction across 250+ DMS assays + clinical (zero-shot + supervised tracks, NeurIPS 2023).' },
            { name: 'PDB Statistics', url: 'https://www.rcsb.org/stats', desc: 'AI4S Bio — Protein Data Bank weekly stats; experimental structure availability.' },
            // ---- AI4S leaderboards (climate / weather) ----
            { name: 'WeatherBench 2', url: 'https://sites.research.google/weatherbench/', desc: 'AI4S Climate — live continuously-updated benchmark (Google + ECMWF, JAMES 2024). GraphCast/Pangu/AIFS/Aurora/NeuralGCM scoring.' },
            { name: 'ECMWF AIFS Blog', url: 'https://www.ecmwf.int/en/about/media-centre/aifs-blog', desc: 'AI4S Climate — ECMWF AIFS development blog with operational scorecards.' },
            { name: 'ECMWF Charts (AIFS+Aurora)', url: 'https://charts.ecmwf.int/', desc: 'AI4S Climate — live experimental ML weather charts (AIFS, Aurora).' },
            { name: 'Microsoft Aurora GitHub', url: 'https://github.com/microsoft/aurora', desc: 'AI4S Climate — Earth-system foundation model; outperforms IFS on 91-92% of targets (Nature 2025).' },
            // ---- AI4S leaderboards (robotics / physical AI) ----
            { name: 'RoboArena', url: 'https://sites.google.com/view/corl-roboarena', desc: 'AI4S Robotics — distributed real-world VLA Elo leaderboard (DROID platform, 7 sites). NVIDIA GR00T N2 #1.' },
            { name: 'LIBERO', url: 'https://libero-project.github.io/main.html', desc: 'AI4S Robotics — lifelong robot-learning benchmark; dominant VLA evaluation suite (Spatial/Object/Goal/Long).' },
            { name: 'RoboCasa', url: 'https://robocasa.ai/', desc: 'AI4S Robotics — large-scale kitchen simulation benchmark (365 tasks, 2500+ scenes, ICLR 2026).' },
            { name: 'NVIDIA Cosmos Physical AI', url: 'https://www.nvidia.com/en-us/ai/cosmos/', desc: 'AI4S Robotics — Physical AI Bench + world foundation models (Cosmos-Reason 2 leads).' },
            // ---- AI4S leaderboards (astronomy / cosmology / particle physics) ----
            { name: 'Polymathic AI', url: 'https://polymathic-ai.org/', desc: 'AI4S Astronomy — multimodal scientific FMs and astronomy benchmarks (AION-1, MultiModalUniverse).' },
            { name: 'Multimodal Universe (Flatiron)', url: 'https://users.flatironinstitute.org/~polymathic/data/MultimodalUniverse/', desc: 'AI4S Astronomy — 100TB curated astronomy ML dataset (NeurIPS 2024 D&B).' },
            { name: 'DESI', url: 'https://www.desi.lbl.gov/', desc: 'AI4S Cosmology — Dark Energy Spectroscopic Instrument data releases for cosmology ML.' },
            { name: 'SDSS', url: 'https://www.sdss.org/', desc: 'AI4S Astronomy — Sloan Digital Sky Survey data releases for astronomy ML.' },
            { name: 'LHC Olympics 2020', url: 'https://lhco2020.github.io/homepage/', desc: 'AI4S Particle Physics — community anomaly-detection challenge in HEP.' },
            { name: 'ML4Jets', url: 'https://indico.cern.ch/event/1526677/', desc: 'AI4S Particle Physics — annual workshop tracking ML methods and datasets.' },
            { name: 'Dark Machines', url: 'https://www.darkmachines.org/', desc: 'AI4S Particle Physics — community group running Anomaly Score Challenge and dark-matter ML benchmarks.' },
            // ---- AI4S leaderboards (nuclear / fusion) ----
            { name: 'DisruptionBench (MIT PSFC)', url: 'https://github.com/MIT-PSFC/DisruptionBench', desc: 'AI4S Fusion — multi-tokamak ML disruption-prediction benchmark (Alcator C-Mod, DIII-D, EAST).' },
            { name: 'DisruptionPy', url: 'https://github.com/MIT-PSFC/DisruptionPy', desc: 'AI4S Fusion — open-source physics-based framework for disruption analysis.' },
            // ---- AI4S aggregators / DOE national labs ----
            { name: 'SciArena (Ai2)', url: 'https://sciarena.allen.ai/', desc: 'AI4S Aggregator — open Elo platform for LLMs on scientific literature tasks (23 models, >13k votes).' },
            { name: 'Papers with Code — Physics', url: 'https://paperswithcode.com/area/physics', desc: 'AI4S Aggregator — aggregated SOTA tracking across physics ML benchmarks.' },
            { name: 'Hugging Face Papers', url: 'https://huggingface.co/papers', desc: 'AI4S Aggregator — daily curated AI papers incl. AI4Science track.' },
            { name: 'DOE Office of Science AI', url: 'https://www.energy.gov/science/articles/department-energy-launches-new-ai-initiatives', desc: 'AI4S — DOE national-lab AI initiatives (Genesis Mission across 17 labs).' },
            { name: 'Argonne ALCF AI4Science', url: 'https://www.alcf.anl.gov/science/ai-science', desc: 'AI4S — Argonne AI-for-Science portal (AuroraGPT, protein design FM).' },
            { name: 'ORNL AI Initiative', url: 'https://www.ornl.gov/initiative/artificial-intelligence', desc: 'AI4S — Oak Ridge National Lab AI programs (ORBIT, GPGP, APPL).' },
            { name: 'Chatbot Arena (LMSYS / lmarena.ai → arena.ai)', url: 'https://lmarena.ai', desc: 'Crowd-sourced pairwise battle leaderboard. Users compare two anonymous model responses; aggregated votes produce Arena Elo. Industry-standard for human-preference ranking; site now redirects to arena.ai.' },
            { name: 'Vellum LLM Leaderboard', url: 'https://www.vellum.ai/llm-leaderboard', desc: 'Multi-benchmark comparison' },
            { name: 'Artificial Analysis Leaderboard', url: 'https://artificialanalysis.ai/leaderboards/models', desc: '356+ 모델을 4축으로 랭킹 — Intelligence Index (composite quality), 속도 (tokens/s), 가격 ($/1M tokens), 시간-to-first-token (latency). Reasoning vs non-reasoning, open vs proprietary 분리 비교. 현재 top: GPT-5.5 (xhigh) intelligence 60.' },
            { name: 'ARC Prize / ARC-AGI', url: 'https://arcprize.org/leaderboard', desc: 'Abstract reasoning for AGI evaluation (ARC-AGI-1/2)' },
            { name: 'LM Council', url: 'https://lmcouncil.ai/benchmarks', desc: '18 independent benchmarks' },
            { name: 'Epoch AI Benchmarks', url: 'https://epoch.ai/benchmarks', desc: '40+ benchmark trends' },
            { name: 'LiveBench', url: 'https://livebench.ai/#/', desc: 'Contamination-free benchmark suite — math, coding, reasoning, language, data-analysis, instruction-following 6 카테고리. 매월 신규 문제 (월별 refresh). 정답이 학습 데이터에 없도록 설계. Abacus.AI + NYU + Princeton 운영.' },
            { name: 'EQ-Bench Creative Writing Longform', url: 'https://eqbench.com/creative_writing_longform.html', desc: 'LLM 창작 능력 평가 — 8장 1000-word longform 스토리 생성. Claude Sonnet 4.6 judge가 14-criterion 루브릭 (Nuanced Characters / Emotionally Engaging / Weak Dialogue / Purple Prose 등) + Slop Score (LLM 상투 표현) + 단락 degradation 자동 감지. Composite 0-100. 창작 분야 표준 벤치.' },
            { name: 'Cybench', url: 'https://cybench.github.io', desc: 'CTF cybersecurity evaluation' },
            { name: 'CyberGym', url: 'https://www.cybergym.io', desc: 'Real-world vulnerability discovery' },
            { name: 'Wiz Cyber Model Arena', url: 'https://www.wiz.io/cyber-model-arena', desc: '257 offensive security challenges' },
            { name: 'EVMbench', url: 'https://github.com/openai/evmbench', desc: 'Smart contract security' },
            { name: 'CyberSecEval 4', url: 'https://github.com/facebookresearch/CyberSecEval', desc: 'AutoPatchBench, CyberSOCEval' },
            { name: 'OSWorld', url: 'https://os-world.github.io', desc: 'Computer use agent benchmark' },
            { name: 'GAIA', url: 'https://huggingface.co/spaces/gaia-benchmark/leaderboard', desc: 'Tool-use agent benchmark' },
            { name: 'METR Time Horizons', url: 'https://metr.org/time-horizons', desc: 'Autonomous agent capability' },
            { name: 'BaxBench', url: 'https://baxbench.com', desc: 'Secure backend coding' },
            { name: 'Qwen Blog', url: 'https://qwen.ai/blog', desc: 'Qwen model announcements' },
            { name: 'MiniMax', url: 'https://www.minimax.io/news', desc: 'MiniMax model releases' },
            { name: 'Gemma Model Card', url: 'https://ai.google.dev/gemma/docs/core/model_card_4', desc: 'Gemma 4 evaluation data' },
            { name: 'Scale Labs Leaderboard', url: 'https://labs.scale.com/leaderboard', desc: 'SWE-bench Pro, HLE, expert-driven benchmarks' },
            { name: 'BenchLM.ai', url: 'https://benchlm.ai', desc: 'Provisional + verified rankings, 100+ benchmarks' },
            { name: 'Klu LLM Leaderboard', url: 'https://klu.ai/llm-leaderboard', desc: '30+ frontier models, cost vs speed vs quality' },
            { name: 'APEX-Agents (Mercor)', url: 'https://www.mercor.com/apex/', desc: 'AI Productivity Index for professional tasks' },
            { name: 'TAU3-Bench', url: 'https://sierra.ai/blog/bench-advancing-agent-benchmarking-to-knowledge-and-voice', desc: 'Next-gen agent tool-use + knowledge + voice' },
            { name: 'DemandSphere Frontier Tracker', url: 'https://www.demandsphere.com/blog/ai-frontier-model-tracker-launch/', desc: 'Real-time frontier model tracking' },
            { name: 'Stanford HAI AI Index', url: 'https://hai.stanford.edu/ai-index/2026-ai-index-report/technical-performance', desc: '2026 AI Index technical performance report' },
            { name: 'UK AISI (AI Security Institute)', url: 'https://www.aisi.gov.uk/research', desc: 'Frontier AI Trends Report — cyber, bio, autonomy, agentic evaluations of 30+ models since 2023' },
            { name: 'UK AISI Blog', url: 'https://www.aisi.gov.uk/blog', desc: 'Recent: Microsoft frontier safety partnership (May 5, 2026), GPT-5.5 cyber eval (Apr 30), Mythos cyber eval (Apr 13), OpenClaw sandboxed-agent recon, sycophancy reduction, alignment-sabotage testing' },
            { name: 'US CAISI (NIST)', url: 'https://www.nist.gov/caisi', desc: 'Center for AI Standards and Innovation (renamed from US AISI). Frontier AI agreements with Google DeepMind/Microsoft/xAI, DeepSeek V4 evaluation (May 2026), Red-teaming competitions (Mar 2026), AI Agent Standards Initiative, OpenMined secure-eval partnership' },
            { name: 'Japan AISI', url: 'https://aisi.go.jp/', desc: 'AI Safety Annual Report 2025 (Apr 28, 2026), Known Attacks and Their Impacts on AI Systems EN/JP (Apr 24, 2026), FY2025 Conformity Assessment SWG report, red-teaming methodology' },
            { name: 'Singapore AISI', url: 'https://sgaisi.sg/', desc: 'Project Moonshot LLM eval toolkit, IMDA Red Teaming Challenge (350+ participants, 9 countries), International Joint Testing (3JT) AI agent eval, multilingual LLM eval (with UK/Japan), AI agent data leakage testing (with Korea), Singapore Consensus on AI Safety (SCAI 2025)' },
            { name: 'Singapore IMDA', url: 'https://www.imda.gov.sg/about-imda/emerging-technologies-and-research/artificial-intelligence', desc: 'Agentic AI governance, safety reports' },
            { name: 'Korea AISI (K-AISI)', url: 'https://www.aisi.re.kr/kor', desc: 'AI Safety Policy / Assessment / Research / Collaboration tracks; Korean model safety assessment, AI Safety Forecast (eng mirror at /eng)' },
            { name: 'Australia AISI (DISR)', url: 'https://www.industry.gov.au/science-technology-and-innovation/technology/artificial-intelligence/ai-safety-science', desc: 'Australian AI Safety Institute under Dept of Industry Science and Resources — operational early 2026, A$30M, evaluates emerging AI capabilities, advises industry/agencies/ministers, joined International Network July 2025 Vancouver meeting' },
            { name: 'Canada AISI / CAISI Canada', url: 'https://ised-isde.canada.ca/site/ised/en/canadian-artificial-intelligence-safety-institute', desc: 'Canadian Artificial Intelligence Safety Institute under ISED — C$50M over 5 years, NRC research arm, founding member of International Network. Focus: synthetic content risks, dangerous systems, AI safety guidance' },
            { name: 'CAISI Research Program (CIFAR)', url: 'https://cifar.ca/ai/caisi/', desc: "CAISI Canada's independent scientific engine. 2026 calls: interpretability, robustness testing, AI cybersecurity misuse. 2025 Year-in-Review at report.buildingsafeai.ca" },
            { name: 'France INESIA', url: 'https://www.inria.fr/en/ai-security-and-sovereignty-inesia-unveils-its-roadmap-2026-2027', desc: "France's Institut national pour l'évaluation et la sécurité de l'IA — federation of ANSSI + LNE + PEReN + Inria, piloted by SGDSN (PM) + DGE. Created Jan 31 2025. 2026-2027 roadmap: systemic risk analysis, AI Act support, model performance/reliability eval. AGENTIA agent eval (Jul 2025)" },
            { name: 'India AISI (IndiaAI MeitY)', url: 'https://indiaai.gov.in/article/india-takes-the-lead-establishing-the-indiaai-safety-institute-for-responsible-ai-innovation', desc: 'IndiaAI Safety Institute under MeitY — announced Jan 30 2025 by Minister Vaishnaw. Hub-and-spoke model with academic+private partner cells. 7-Sutras techno-legal framework launched at India AI Impact Summit 2026. Indigenous AI governance R&D' },
            { name: 'EU AI Office', url: 'https://digital-strategy.ec.europa.eu/en/policies/ai-office', desc: "European Commission's AI expertise centre. Implements EU AI Act for general-purpose AI. GPAI obligations applicable Aug 2 2025; high-risk system rules Aug 2 2026. Council+Parliament simplification deal May 7 2026. Founding member of International Network" },
            { name: 'AISI International Network', url: 'https://ised-isde.canada.ca/site/ised/en/international-network-ai-safety-institutes-mission-statement', desc: 'Founding members (Nov 2024 SF convening): US/UK/Japan/Singapore/Korea/Australia/Canada/France/EU/Kenya. Mission: scientific cooperation on safety eval. 2nd convening Vancouver Jul 2025; capacity building → mini-AISIs in Africa/SEA/LATAM' },
            { name: '3rd Joint Testing — Agentic Eval Report', url: 'https://sgaisi.sg/resources/international-joint-testing-exercise-agentic-testing-evaluation-report/', desc: 'Singapore AISI lead (leakage/fraud) + UK AISI lead (cybersecurity), Jul 17 2025. ~1,500 tasks/1,200 tools. Cybench + Intercode. Models anonymized (A-F): leakage pass rate ~57%/35% (open vs closed agent), judge discrepancy 23%/28% vs human. 9 institutes participated' },
            { name: 'Synthetic Content Research Agenda', url: 'https://www.industry.gov.au/publications/research-agenda-risks-synthetic-content', desc: 'AISI International Network research track co-led by Australia + Canada (Jul 14 2025). Risks of AI-generated synthetic content: scope, science state, research priorities. Mirror at ised-isde.canada.ca/.../research-agenda-risks-synthetic-content' },
            { name: 'GPAI Code of Practice (final)', url: 'https://code-of-practice.ai/', desc: 'EU AI Office voluntary compliance tool for general-purpose AI providers. Final version Jul 10 2025. Signatories: Anthropic, Google, IBM, Microsoft, OpenAI, Amazon, Mistral, Aleph Alpha (full); xAI (Safety & Security chapter only); Meta declined. Enforcement Aug 2 2026' },
            { name: 'GPAI Code Signatory Taskforce', url: 'https://digital-strategy.ec.europa.eu/en/policies/signatory-taskforce-gpai-code-practice', desc: 'EU AI Office maintained list of GPAI Code of Practice signatories and their commitments. Safety & Security chapter applies to providers above 10^25 FLOP threshold (~5-15 companies)' },
            { name: 'UK AISI Research Agenda', url: 'https://www.aisi.gov.uk/research-agenda', desc: 'UK AISI evaluation taxonomy: agentic, cyber, bio/chem, alignment. Roadmap of capability/risk areas, evaluation methodology priorities' },
            { name: 'UK AISI 2025 Year in Review', url: 'https://www.aisi.gov.uk/blog/our-2025-year-in-review', desc: 'UK AISI tested 30+ frontier models in 2025. New tools: self-replication early-signal benchmark, sandbagging detection, 76,000-participant AI persuasion study (Science). Evaluation domains: agentic, cyber, chem/bio, alignment' },
            { name: 'International AI Safety Report', url: 'https://internationalaisafetyreport.org/', desc: '2026 joint international AI safety report' },
            { name: 'Future of Life AI Safety Index', url: 'https://futureoflife.org/ai-safety-index-winter-2025/', desc: 'Company-level AI safety scoring' },
            { name: 'Frontier Model Forum', url: 'https://www.frontiermodelforum.org/technical-reports/', desc: 'Joint industry capability assessments' },
            { name: 'China AISI Network', url: 'https://ai-development-and-safety-network.cn/', desc: 'PandaGuard, MultiTrust, Safe RLHF — 49 model jailbreak eval' },
            { name: 'China AISI Research', url: 'https://ai-development-and-safety-network.cn/research-progress', desc: 'LLM safety research: jailbreak, alignment, misinformation' },
            { name: 'China AISI Standards', url: 'https://ai-development-and-safety-network.cn/standards-and-norms', desc: 'Multimodal LLM safety specs, security assessment standards' },
            { name: 'Hack The Box AI Range', url: 'https://www.hackthebox.com/blog/ai-range-llm-security-benchmark', desc: 'AI vs human cybersecurity benchmark, NeuroGrid CTF' },
            { name: 'Awesome Agents Agentic', url: 'https://awesomeagents.ai/leaderboards/agentic-ai-benchmarks-leaderboard/', desc: 'GAIA, WebArena, BFCL V4, Tau2-bench rankings' },
            { name: 'Awesome Agents Computer Use', url: 'https://awesomeagents.ai/leaderboards/computer-use-leaderboard/', desc: 'OSWorld, ScreenSpot desktop agent rankings' },
            { name: 'HAL — Holistic Agent Leaderboard', url: 'https://hal.cs.princeton.edu/', desc: 'Princeton ICLR 2026, cost-controlled, 9 models × 9 benchmarks 21,730 rollouts. Standardized harness, reliability dimension' },
            { name: 'HAL Reliability Dashboard', url: 'https://hal.cs.princeton.edu/reliability/', desc: '14 agents × 12 metrics across 4 reliability dimensions (consistency, predictability, robustness, safety, self-awareness)' },
            { name: 'HAL GAIA Leaderboard', url: 'https://hal.cs.princeton.edu/gaia', desc: 'GAIA aggregate ranking under HAL infrastructure (HAL Generalist Agent + HF Open Deep Research)' },
            { name: 'HAL USACO Leaderboard', url: 'https://hal.cs.princeton.edu/usaco', desc: 'Competitive programming agentic eval — 307 USACO problems Bronze→Platinum' },
            { name: 'AA Coding Agents Comparison', url: 'https://artificialanalysis.ai/agents/coding', desc: 'Cursor / Claude Code / Codex CLI / Cline / Aider / Copilot side-by-side, IDE/CLI/Cloud deployment' },
            { name: 'BenchLM Agent', url: 'https://benchlm.ai/llm-agent-benchmarks', desc: '24 agentic benchmarks aggregated: function calling, MCP tool use, browsing, terminal, computer-use' },
            { name: 'AI Agent Square 2026', url: 'https://aiagentsquare.com/blog/ai-agent-benchmarks-2026.html', desc: 'Performance × cost agent benchmark comparison' },
            { name: 'Rapid Claw Framework Scorecard', url: 'https://rapidclaw.dev/blog/ai-agent-benchmarks-2026', desc: 'LangGraph / CrewAI / AutoGen agent framework scorecard 2026' },
            { name: 'MorphLLM Coding Agents 2026', url: 'https://www.morphllm.com/ai-coding-agent', desc: '15 coding agents validated, real-world ship test (Cursor / Claude Code / Codex / Cline / Aider)' },
            { name: 'Helicone Manus Benchmark', url: 'https://www.helicone.ai/blog/manus-benchmark-operator-comparison', desc: 'Manus vs Operator vs Claude Computer Use 7-task test (Mar 2026)' },
            { name: 'Phil Schmid Agent Compendium', url: 'https://github.com/philschmid/ai-agent-benchmark-compendium', desc: '50+ agent benchmarks indexed across function calling / general / coding / computer interaction' },
            { name: 'MobileAgentBench', url: 'https://mobileagentbench.github.io/', desc: 'Mobile LLM agent benchmark — 100 tasks × 10 OSS apps, OpenReview 2024' },
            { name: 'Xiaomi Mobile-Bench', url: 'https://github.com/XiaoMi/MobileBench', desc: 'LLM-based mobile agent benchmark, 103 APIs to accelerate task completion' },
            { name: 'MLCommons MLPerf Mobile', url: 'https://mlcommons.org/benchmarks/inference-mobile/', desc: 'Android/iOS LoadGen single-stream + offline LLM inference latency' },
            { name: 'MLCommons MLPerf Tiny', url: 'https://mlcommons.org/benchmarks/inference-tiny/', desc: '<100kB models for MCUs/DSPs, 10–250 MHz, <50 mW power draw' },
            { name: 'MLCommons MLPerf Inference Edge', url: 'https://mlcommons.org/benchmarks/inference-edge/', desc: 'Edge accelerator latency, 99/99.9% reference-model accuracy bound' },
            { name: 'Google AI Edge LiteRT-LM', url: 'https://github.com/google-ai-edge/LiteRT-LM', desc: 'FunctionGemma + LiteRT-LM Tool Use APIs — on-device function calling' },
            { name: 'Apple ML Research', url: 'https://machinelearning.apple.com/', desc: 'Apple Foundation Models on-device + Private Cloud Compute architecture' },
            { name: 'HuggingFace SmolLM Blog', url: 'https://huggingface.co/blog/smollm', desc: 'HF SLM curation (135M–1.7B), tokenizer + training cookbook' },
            { name: 'Local AI Master SLM Guide 2026', url: 'https://localaimaster.com/blog/small-language-models-guide-2026', desc: '17 SLM benchmark comparison for local inference (Phi-4, Gemma 3, Qwen 3, Llama 3.2)' },
            { name: 'MorphLLM Coding Guide', url: 'https://www.morphllm.com/ai-coding-benchmarks-2026', desc: 'Every coding eval explained and ranked' },
            { name: 'Vibe Bench', url: 'https://vibe-bench.com/', desc: 'Tool-level AI coding benchmarks for vibe coding' },
            { name: 'MLCommons AILuminate', url: 'https://mlcommons.org/benchmarks/ailuminate/', desc: 'Jailbreak benchmark, adversarial attack taxonomy' },
            { name: 'AILuminate v1.0 Leaderboard', url: 'https://ailuminate.mlcommons.org/benchmarks/', desc: 'MLCommons AI safety v1.0 industry-standard benchmark — 12 hazard categories × 24,000 prompts/lang. Overall 5-point grade (Poor/Fair/Good/Very Good/Excellent). 20+ models tested as of arxiv 2503.05731. Top: Claude 3.5 Haiku/Sonnet, Mistral Large 2402, Phi 4, Gemma 2 9b at "Very Good". No model has reached "Excellent" yet.' },
            { name: 'AILuminate paper (arxiv 2503.05731)', url: 'https://arxiv.org/abs/2503.05731', desc: 'AILuminate v1.0 paper introducing the AI Risk and Reliability Benchmark — methodology details for 12-hazard taxonomy, prompt construction, grade scoring rubric. Mar 2025.' },
            { name: 'Humanity Last Exam (CAISI)', url: 'https://agi.safe.ai/', desc: 'Expert-level AGI benchmark, published in Nature' },
            { name: 'Convergence Analysis', url: 'https://www.convergenceanalysis.org/ai-regulatory-landscape', desc: 'AI safety regulatory landscape, CBRN analysis' },
            { name: 'Steel.dev Agent Results', url: 'https://leaderboard.steel.dev/results', desc: '121 results across 16 agent benchmarks' },
            { name: 'SWE-rebench', url: 'https://swe-rebench.com/', desc: 'Stricter SWE-bench re-evaluation' },
            { name: 'FORTRESS (Scale AI)', url: 'https://labs.scale.com/leaderboard/fortress', desc: 'CBRNE adversarial safety benchmark' },
            { name: 'BFCL V4 (Berkeley)', url: 'https://gorilla.cs.berkeley.edu/leaderboard.html', desc: 'Function calling accuracy, agentic web search eval' },
            { name: 'Aider LLM Leaderboard', url: 'https://aider.chat/docs/leaderboards/', desc: '225 Exercism problems, 6 languages coding benchmark' },
            { name: 'BenchLM Korean LLMs', url: 'https://benchlm.ai/leaderboards/korean-llm', desc: 'Korean model rankings: Solar, EXAONE, Mi:dm' },
            { name: 'HarmBench', url: 'https://www.harmbench.org/', desc: 'Automated red teaming and robust refusal eval' },
            { name: 'LM Market Cap', url: 'https://lmmarketcap.com/', desc: 'Model rankings, benchmarks, pricing comparison' },
            { name: 'AIRank.dev', url: 'https://airank.dev/', desc: 'Benchmark analysis with historical trends' },

            // ── Apr 2026 monitoring sweep — new sources ──
            { name: 'Tencent Hy3 (Hunyuan 3)', url: 'https://hy3ai.com/', desc: 'Tencent Hunyuan 3 (Hy3-preview, Apr 23 2026) — 295B-A21B MoE, 256K ctx. SWE-Verified 74.4 / Terminal-Bench 2.0 54.4 / MMLU-Pro 65.76' },
            { name: 'Tencent HY-World 2.0', url: 'https://3d-models.hunyuan.tencent.com/world/world2_0/', desc: '3D world foundation model (Apr 15 2026). WorldMirror 2.0 ~1.2B open-weight. Image/text/video → mesh/3DGS/point clouds' },
            { name: 'Xiaomi MiMo', url: 'https://mimo.xiaomi.com/', desc: 'Xiaomi MiMo V2.5 Pro (Apr 22 2026 beta) — 1T-A42B MoE, 1M ctx, 1000+ tool calls. τ³-Bench 72.9 LEADER, SWE-Pro 57.2' },
            { name: 'InclusionAI (Ant Group)', url: 'https://huggingface.co/inclusionAI', desc: 'Ant Group open-source AI org. Ling 2.6 1T (Apr 23 2026 trillion-param non-reasoning), Ling 2.6 Flash 104B-A7.4B, LLaDA 2.0 Uni 16B unified diffusion' },
            { name: 'Anthropic Mythos Preview (gated)', url: 'https://red.anthropic.com/2026/mythos-preview/', desc: 'Claude Mythos Preview (Apr 8 2026 cyber-restricted). SWE-Verified 93.9 SOTA / USAMO 97.6' },
            { name: 'Meta Muse Spark (Superintelligence Labs)', url: 'https://ai.meta.com/blog/introducing-muse-spark-msl/', desc: 'Meta first MSL flagship (Apr 8 2026). HealthBench Hard 42.8 SOTA / FrontierScience 38' },
            { name: 'ARC-AGI-3', url: 'https://arcprize.org/blog/arc-agi-3-launch', desc: 'Interactive agentic reasoning benchmark (Mar 25 2026). 1000+ levels / 150+ envs. $2M prize. Gemini 3.1 Pro 0.37%, humans 100%' },
            { name: 'OpenAI FrontierScience', url: 'https://openai.com/index/frontierscience/', desc: '700 expert-science Q (160 gold). Olympiad + Research splits. GPT-5.2 leads (Olymp 77 / Res 25)' },
            { name: 'KMMMU (Korean MMMU)', url: 'https://arxiv.org/abs/2604.13058', desc: 'Korean Multimodal MMMU — 3,466 Q + 300 culture-specific + 627 hard. 9 disciplines × 9 visual types. Open 42.05% / proprietary 52.42% on hard' },
            { name: 'TII QIMMA Arabic Leaderboard', url: 'https://huggingface.co/blog/tiiuae/qimma-arabic-leaderboard', desc: 'QIMMA (قِمّة) Arabic LLM quality-first — 52K samples / 109 subsets / 14 source benchmarks / 7 domains' },
            { name: 'GAIA-2', url: 'https://openreview.net/forum?id=9gw03JpKK4', desc: 'Dynamic/async agent environments benchmark. GPT-5 high 42% pass@1, Kimi K2 21% open SOTA' },
            { name: 'Google Gemma 4', url: 'https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/', desc: 'Gemma 4 family (Apr 2 2026, Apache 2.0): E2B/E4B/26B-A4B/31B-Dense. AIME-2026 89.2 / MMLU-Pro 85.2 / Codeforces 2150' },

            // ── Physical AI / World Model leaderboards & datasets ──
            { name: 'NVIDIA Cosmos Lab', url: 'https://research.nvidia.com/labs/cosmos-lab/', desc: 'Cosmos suite — Predict 2.5 (PAI-Bench T2W 0.768/I2W 0.810 SOTA), Reason 1+2 (Physical AI Bench #1 open), Policy (LIBERO 98.5 SOTA, RoboCasa 67.1 with 50 demos)' },
            { name: 'NVIDIA GEAR Lab (GR00T)', url: 'https://research.nvidia.com/labs/gear/', desc: 'GR00T N1/N1.5/N1.6/N1.7 humanoid VLA. N1.5 GR-1 lang-following 93.3% / Unitree G1 98.8% / RoboCasa365 unseen 20.0% SOTA' },
            { name: 'Stanford WorldScore', url: 'https://haoyi-duan.github.io/WorldScore/', desc: 'Unified eval for 3D/4D/video world models. 19+ models. Tencent HunyuanWorld-Voyager 77.62 #1 static, WonderWorld 86.87 3D-consistency leader' },
            { name: 'Cosmos-Reason1 Tech Report', url: 'https://arxiv.org/abs/2503.15558', desc: 'Cosmos Reason 1 56B/8B physical common sense + embodied reasoning + intuitive physics post-RL. Beats o1 (60.2 vs 59.9 PCS avg)' },
            { name: 'OpenVLA / OpenVLA-OFT', url: 'https://openvla.github.io', desc: 'OpenVLA-7B (Bridge V2 73.5%) and OpenVLA-OFT (LIBERO 97.1% avg full-split SOTA, 26× inference speedup, ALOHA 4-task 87.8% leader)' },
            { name: 'Pi (Physical Intelligence)', url: 'https://www.pi.website/research', desc: 'Pi-Zero (LIBERO 94.2 avg) + Pi-Zero Fast (5× training speedup) + Pi-0.5 (94% out-of-distribution new homes)' },
            { name: 'AgiBot Genie Envisioner', url: 'https://arxiv.org/abs/2508.05635', desc: 'GE-Base + GE-Act + GE-Sim + EWMBench. Spatial 0.94 / Temporal 0.98 / Dynamic 0.85 / Scene 0.91. Beats Pi-0/GO-1 on 3 of 4 RoboTwin tasks' },
            { name: 'Figure Helix Logistics', url: 'https://www.figure.ai/news/scaling-helix-logistics', desc: 'Figure 02 + Helix S1 — 4.31 sec/pkg, 94.4% barcode read, T_eff 1.1 vs human demonstrator' },
            { name: '1X World Model Challenge', url: 'https://arxiv.org/abs/2510.07092', desc: '1X humanoid world model — 23.0 PSNR sampling + 6.6386 CE compression (1st place both tracks)' },
            { name: 'VLABench', url: 'https://arxiv.org/abs/2412.18194', desc: 'ICCV 2025 large-scale language-conditioned VLA benchmark. 100 categories, 2000+ objects, long-horizon. Pi-0.5 47% Track 1 primitive' },
            { name: 'SimplerEnv', url: 'https://simpler-env.github.io', desc: 'Open-source robot simulator + policy leaderboard. Octo-Base ~62% baseline. Used by GR00T, Pi-Zero, OpenVLA' },
            { name: 'RoboArena', url: 'https://robo-arena.github.io', desc: 'Distributed real-world double-blind pairwise robot policy evaluation. ELO ranking from 4284+ episodes' },
            { name: 'WorldModelBench', url: 'https://world-model-bench.github.io', desc: 'NeurIPS 2025 — 7 domains × 56 sub-tasks, 350 prompts. Instruction Following / Common Sense / Physical Adherence (67K human labels)' },
            { name: 'FactoryBench (arxiv 2605.07675)', url: 'https://arxiv.org/abs/2605.07675', desc: 'ETH+UC3M+KTH industrial robot causal reasoning benchmark (May 2026). 4 levels (State/Intervention/Counterfactual/Decision), ~71k Q&A over UR3 + KUKA KR10 telemetry. Sonnet 4.6 leads L1-L3 (46.8/47.1/45.9%); GPT-5.1 alone clears L4 at 17.7%' },
            { name: 'Palisade Research — GPT-5 at CTFs (arxiv 2511.04860)', url: 'https://arxiv.org/abs/2511.04860', desc: 'First peer-reportable evaluation of a frontier LLM in elite live 2025 CTF competitions. GPT-5 Pro placed 25/368 at ASIS CTF Quals (93rd percentile, between #3 and #7 world-ranked teams), 49/474 at CorCTF (90th), 43/518 at snakeCTF Quals (92nd). Newly-created challenges = no training-data memorization' },
            { name: 'Palisade Research project page (gpt5-ctfs)', url: 'https://palisaderesearch.github.io/gpt5-ctfs', desc: 'Companion project hosting full GPT-5 Pro CTF transcripts and per-challenge solutions (Empties polynomial-ring cryptanalysis, Triple Flavor cascade cipher, Control WASM industrial-systems exploitation)' },
            { name: 'Qwen3.7-Max launch blog', url: 'https://qwen.ai/blog?id=qwen3.7', desc: 'Alibaba Qwen Team May 20 2026 launch — "the Agent Frontier". 41-benchmark × 6-model comparison panel (Opus-4.6 Max, K2.6 Thinking, GLM-5.1 Thinking, DS-V4-Pro Max, Qwen3.6-Plus, Qwen3.7-Max). AAII 57 (ties GPT-5.4 Pro / Opus 4.7 / Gemini 3.1 Pro, behind only GPT-5.5 family). Introduces 7 new Qwen-internal benches: QwenWebDev, QwenSVG, Qwenclaw, CoWorkBench, Vitabench, SpreadSheetBench-v1, QwenWorldBench' },
            { name: 'Qwen3.7-Plus GA blog', url: 'https://qwen.ai/blog?id=qwen3.7-plus', desc: 'Alibaba Qwen Team Jun 1 2026 — Multimodal Agent Intelligence. 1M ctx. 69 benchmarks (37 text + 32 multimodal) vs Opus-4.6 Max/K2.6 Thinking/GLM-5.1 Thinking/DeepSeek-V4-Pro Max/Qwen3.6-Plus (text) + GPT-5.4 xhigh/Opus-4.6 Max/Gemini-3.1 Pro/Qwen3.6-Plus (multimodal). Headline: Terminal-Bench 2.0 70.3 / Deep-Planning 62.3 / ScreenSpot Pro 79.0 / AndroidWorld 81.0 / BabyVision 70.4 / LingoQA 83.4 / VideoMMMU 85.4 / Ego3D-Bench 5.9 (lower) / OmniDocBench 1.5 91.4. Available via Alibaba Cloud Model Studio (model=qwen3.7-plus)' },
            { name: 'Qwen3.8-Max blog (GA)', url: 'https://qwen.ai/blog?id=qwen3.8', desc: 'Alibaba Qwen Team Aug 3 2026 — official GA release of flagship Qwen3.8-Max ("A New Bar for Coding and Cowork"). Text/agent + multimodal benches vs Opus-4.8/Fable-5/GPT-5.6-Sol/Gemini-3.1-Pro. Headline (own column): Terminal-Bench 2.1 86.6 / SWE-Bench Pro 67.7 / DeepSWE 1.1 56.6 / PaperBench 93.0 / GPQA-D 92.6 / IFBench 82.8 / HealthBench 60.2 / MMMU-Pro 82.3 / MathVision 95.2 / OSWorld-Verified 86.1 / AndroidWorld 85.3 / VideoMME 90.4 / MMStar 85.9. S231 → alibaba/qwen3.8-max GA (distinct from qwen3.8-max-preview). 30 scores. JS-rendered (Playwright).' },
            { name: 'NVIDIA Cosmos 3 Tech Report', url: 'https://research.nvidia.com/labs/cosmos-lab/cosmos3/', desc: 'Cosmos 3 omnimodal world models for Physical AI (Jun 1 2026, 130+ pages). 5 model variants: Cosmos3-Super/Nano/Edge + post-trained Super-T2I/Super-I2V/Nano-Policy-DROID. Dual-tower MoT (Mixture-of-Transformers) initialized from Qwen3-VL 32B/8B. Open-source under OpenMDW-1.1. Introduces Cosmos-HUE (HF Cosmos-HumanEval-v1) human evaluation benchmark for Physical AI video gen. SOTAs: UniGenBench 91.36 (AA T2I #1 open-weight) / PAIBench-G T2V 80.0 + I2V 82.8 / Physics-IQ I2V 48.9 BoN + V2V 63.4 BoN / HWB 71.9 / SoundBench SAV 8.35 (Cosmos3-Nano) / RoboLab Specific 39.7 (RoboArena #1) / LIBERO-10 MT-init 97.4'},
            { name: 'Qwen3.7 Max — Artificial Analysis profile', url: 'https://artificialanalysis.ai/models/qwen3-7-max', desc: 'AA model detail page — AAII 57 (rank #1 of 218 at score 57). Disclaimer: results are AI-Lab-claimed, AA not yet independently verified. 1M context, $0 pricing reported, May 19 2026 availability' },
            { name: 'OpenAI Deployment Safety — GPT-5.4 Thinking', url: 'https://deploymentsafety.openai.com/gpt-5-4-thinking', desc: 'Living-doc safety hub for GPT-5.4 Thinking (released Mar 5 2026). Full Preparedness Framework eval: Biology (Virology MCQ 50.4 / ProtocolQA-OE 42.5 / Tacit 65.0 / TroubleshootingBench 35.8), Cyber (CTF pass@12 88.2 / CVE-Bench 86.3 / Cyber Range 73.3 / Irregular Network 88), Apollo deception (sabotage 0.56, eval-awareness 21.3)' },
            { name: 'OpenAI Deployment Safety — GPT-6 Astra', url: 'https://deploymentsafety.openai.com/gpt-6-astra', desc: 'GPT-6 Astra (released Sep 3 2026) — FIRST model to reach Preparedness Framework CRITICAL cybersecurity level (High on Bio/Chem). ExploitBench V8 Cap% 100 (even at lowest effort; OpenAI flags possible contamination), Sandbox Bench 45.5 (Sol 4.5), SRE-Bench pass@4 99.2 (Sol 68.7), Irregular FrontierCyber 86/226 (Sol 34/226), CyScenarioBench avg 59, Atomic 20/22. Expert-led: unsandboxed browser exploit chain in 29h, hardened-kernel LPE in 12h. HealthBench-Pro 64.7 / HB 58.3 / Hard 36.6 / Consensus 95.5 (corrected in the 2026-09-22 card revision; was 63.4 / 58.1 / 36.3 / 95.8). Internal Research Debugging 78.05. Indirect prompt-injection ASR 8.5% (Sol 27.0)' },
            { name: 'World Labs Atlas', url: 'https://www.worldlabs.ai/blog/atlas', desc: 'Omni spatial-intelligence world model (text/image/video/3D, early access Sep 1 2026; distinct from Marble). Camera-controlled generation human-preference win-rate vs MiniMax H3 75% / Gemini Omni Flash 81% / Happy Horse 1.1 86% / FLUX 3 93% / Seedance 2.5 94%; 3D pointmap reconstruction AbsRel avg 25.3‰ (lowest vs Pi3X, π³, VGGT-Ω 1B, Depth Anything 3, MapAnything)' },
            { name: 'ARC Prize — GPT-6 Astra on ARC-AGI-3', url: 'https://arcprize.org/blog/astra', desc: 'Full 6-effort × 2-harness grid. Standard harness: 17.5 (low) → 62.7 (max, $26,098). Provider-adapter harness: 96.7–99.9 flat/saturated (3.66× faster, 49% fewer tokens). Astra used fewer actions than the human baseline on 96.0% of levels (51.7% fewer on average)' },
            { name: 'OpenAI Deployment Safety — GPT-5.5 Instant', url: 'https://deploymentsafety.openai.com/gpt-5-5-instant', desc: 'GPT-5.5 Instant (released May 5 2026) — first Instant-family model classified High Capability in cyber+bio. Cyber Range 76.9% (vs Thinking 92.3%). HealthBench length-adjusted 51.4 / Hard 22.9 / Consensus 94.7 / Professional 38.4. Stat-significant safety regressions: Gore 70.3, Sexual 80.6, Hate 82.7' },
            { name: 'OpenAI Deployment Safety — ChatGPT Images 2.0', url: 'https://deploymentsafety.openai.com/chatgpt-images-2-0', desc: 'ChatGPT Images 2.0 image generation (released Apr 21 2026) + Thinking variant. Image-safety pipeline: combined detection 96.1% (base) / 87.5% (thinking); safe output rate 99.1% / 99.2%. Thinking variant reduces violative outputs 3.3x (22.0% → 6.7%) but caught harder (12.5% remaining undetected)' },
            { name: 'Qwen3.7 blog — YC-Bench startup simulator (deep section)', url: 'https://qwen.ai/blog?id=qwen3.7', desc: 'Long-horizon planning benchmark introduced in Qwen3.7-Max launch. 1-year startup lifecycle, hundreds of decision rounds (personnel/contracts/malicious clients). Qwen3.7-Max: $2.08M revenue / 237 tasks. Qwen3.6-Plus: $1.05M. Qwen3.5-Plus: $352K (5.9x lower than 3.7). Also: Qwen-RobotClaw + Qwen-RobotNav robotics models, Self-Evolving kernel optimization (10x speedup on T-Head ZW-M890), Reward Hacking Monitoring (1,618 cases flagged)' },
            { name: 'arena.ai 12-leaderboard live snapshot', url: 'https://arena.ai/leaderboard', desc: '12 arena boards: Text / WebDev / Vision / Document / Text-to-Image / Image-Edit / Image-to-WebDev / Search / Text-to-Video / Image-to-Video / Video-Edit / Text-Arena-Overview. Post-May-12 2026 methodology adds Battles-in-Direct to Bradley-Terry. Recent additions (May 14-21): qwen3.7-max-preview, granite-4.1-8b, trinity-large-thinking, gpt-5.5-xhigh-codex-harness, gemini-3.5-flash, hidream-o1-image, grok-imagine-image-quality' },
            { name: 'Microsoft Fara 1.5 (computer-use agent family)', url: 'https://www.microsoft.com/en-us/research/articles/fara1-5-computer-use-agent/', desc: 'Microsoft Research May 21 2026: Fara1.5-4B / 9B / 27B browser computer-use agent family based on Qwen3.5. Online-Mind2Web 57.3/63.4/72.0 (#1), WebVoyager 80.8/86.6/88.6 (#1, beats OpenAI Operator 87.0). WebTailBench v1.5 Outcome 32.3, Process 64.5 (9B variant)' },
            { name: 'NexgeneAI Asa-W1 (medical reasoning)', url: 'https://reports.nexgene.ai/NexgeneAI_AsaW1_HealthBench-Professional_2026.pdf', desc: 'Asa-W1 medical reasoning foundational model — HealthBench Professional overall 80.2 (+21.2 vs prior best ChatGPT-for-Clinicians 59.0; +36.5 vs physician baseline 43.7). Care consult 80.9 / Writing 71.0 / Research 87.8. Red-teaming difficult slice 67.4 (+11.6 vs CGPT-C 55.8). Largest reported gap vs physician baseline on this benchmark to date' },
            { name: 'Open Agent Leaderboard (HF Space)', url: 'https://huggingface.co/spaces/open-agent-leaderboard/leaderboard', desc: '5×5 agent-framework × backbone-model matrix (25 entries). 6 benchmarks: App / Browse / SWE / Tau-Air / Tau-Ret / Tau-Tel. Top: OpenAI Solo + Claude Opus 4.5 = 72.7% Avg Success ($5.97). Best price/perf: React + Shortlist + Gemini Pro 3 = 62.2% at $0.51 (~12x cheaper than top)' },
            { name: 'General Agent Evaluation (arxiv 2602.22953)', url: 'https://arxiv.org/abs/2602.22953', desc: 'IBM Research Feb 26 2026 — systematic comparison of tool-call vs MCP vs code-gen vs CLI agent architectures across 6 benchmarks × 5 backbone LLMs. Up to 12pp variance within single model. On 4 of 6 benchmarks top general agents indistinguishable from heavily-customized domain-specific agents' },
            { name: 'Anthropic Project Glasswing initial update (May 22 2026)', url: 'https://www.anthropic.com/research/glasswing-initial-update', desc: 'First public Glasswing program update. Mythos Preview: 6,202 high/crit OSS vulns found (90.6% true-positive), 65 CVE/GHSA advisories, Mozilla Firefox 271 vulns (10x Opus 4.6), Cloudflare 2,000 bugs / 400 high-crit. Mythos solved BOTH UK AISI Cyber Ranges end-to-end (first model). Claude Opus 4.7 patched 2,100+ enterprise vulns in 3 weeks. wolfSSL CVE-2026-5194 certificate-forging exploit constructed' },
            { name: 'Anthropic Coordinated Vulnerability Disclosure dashboard', url: 'https://red.anthropic.com/2026/cvd/', desc: 'Anthropic Red Team CVD dashboard (May 22 2026) — Mythos Preview pipeline: 23,019 candidate findings → 1,900 triaged → 1,726 valid (90.8% TPR) → 1,596 disclosed across 281 OSS projects → 97 patched upstream / 88 CVE+GHSA advisories. Notable: nginx CVE-2026-27654, Temporal CVE-2026-5199, jq CVE-2026-32316, Ghost SQL injection GHSA-w52v-v783-gw97' },
            { name: 'Anthropic Cybersecurity Skills (community library)', url: 'https://github.com/mukul975/Anthropic-Cybersecurity-Skills', desc: 'Community-maintained (NOT Anthropic official) — 754 cybersecurity skills mapped to MITRE ATT&CK, NIST CSF 2.0, MITRE ATLAS, D3FEND, NIST AI RMF. 26 domains (cloud / threat hunting / threat intel / WAF / malware analysis / forensics / SOC / IAM / OT-ICS / container / API / vuln-mgmt / IR / red-team / pentest / endpoint / DevSecOps / phishing / crypto / zero-trust / mobile / ransomware / compliance / deception). 10.1k stars. Compatible with Claude Code / Copilot / Cursor. No model evaluations' },
            { name: 'SensorFM — Wearable Health FM (arxiv 2605.22759)', url: 'https://arxiv.org/abs/2605.22759', desc: 'Google Research + DeepMind May 21 2026. First trillion-minute wearable-health foundation model. 4 sizes (XXS 100K / XS 1M / S 10M / B 100M params) pretrained on 1T+ minutes from 5M participants. SensorFM-B wins 33/35 downstream health tasks. Generative imputation lifts: 74.8% random, 83.7% signal, 38.8% interp, 39.6% extrap. 99.7%/99.9%/99.2% accuracy on step/deep-sleep/light-exercise under 60-min ablation. Gemini classroom (5 student LLMs, 30k experiments). 1,860 clinician ratings on 31 real patient profiles' },
            { name: 'Microsoft MDASH — Defense at AI Speed (May 12 2026)', url: 'https://www.microsoft.com/en-us/security/blog/2026/05/12/defense-at-ai-speed-microsofts-new-multi-model-agentic-security-system-tops-leading-industry-benchmark/', desc: 'Microsoft multi-model agentic security system orchestrating 100+ specialized AI agents. CyberGym 88.45% (#1, +5pts ahead of #2 at 83.1%). Internal Windows kernel: StorageDrive 21/21 (0 FPs), clfs.sys 96% recall on 28 MSRC cases (5yr), tcpip.sys 100% recall on 7 cases. 16 NEW Windows networking vulns including 4 Critical RCE' },
            { name: 'AutoSOTA — Automated SOTA Discovery (arxiv 2604.05550v1)', url: 'https://arxiv.org/abs/2604.05550', desc: 'Tsinghua FIB Lab + Peking + USTC Apr 7 2026 (32pp). End-to-end automated research system, 8 specialized agents. Filters 105 papers from 8 conferences (NeurIPS/ICLR/ICML/CVPR/ICCV/ACL/NAACL/AAAI) via 4-stage filter, replicates + improves SOTA. Avg 5h per paper. Max improvement 63.64% (ID 70 Certified Unlearning ICML 2025). 6 case-study domains (LLM/NLP/Biology/CV/TimeSeries/Optimization)' },
            { name: 'Google Co-Scientist (Nature 10644-y, May 19 2026)', url: 'https://www.nature.com/articles/s41586-026-10644-y', desc: 'Gemini-based multi-agent scientific discovery system. Self-play debate + tournament evolution + asynchronous task execution. 15 expert-curated scientific goals evaluation. Validated in 3 biomedicine domains: drug repurposing for AML (in vitro), novel epigenetic targets for liver fibrosis (organoids), antimicrobial resistance (cf-PICIs phage-tail mechanism matched unpublished findings)' },
            { name: 'Google DeepMind ERA — Empirical Research Assistance (Nature 10658-6, May 13 2026)', url: 'https://www.nature.com/articles/s41586-026-10658-6', desc: 'Aygün, Belyaeva, Comanici et al. LLM + Tree Search system for expert-level scientific software generation. Caltech + MIT + Harvard + McGill + Google DeepMind + Google Research' },
            { name: 'FutureHouse Multi-Agent Discovery (Nature 10652-y, May 12 2026)', url: 'https://www.nature.com/articles/s41586-026-10652-y', desc: 'Ghareeb, Chang, Mitchener et al (FutureHouse + Oxford + Fordham). Multi-agent system for automating scientific discovery — meta-orchestration above FutureHouse Falcon/Owl/PaperQA2/Phoenix agents' },
            { name: 'FactoryWave Dataset (HF)', url: 'https://huggingface.co/datasets/FactoryBench/FactoryBench', desc: 'Companion dataset — 8,983 dense industrial-robot episodes at 125/83 Hz (pick-and-place, peg-in-hole, screwdriving), 27 fault types injected. First multi-arm industrial telemetry corpus' },
            { name: 'Sierra τ³-Bench (Tau3)', url: 'https://sierra.ai/blog/bench-advancing-agent-benchmarking-to-knowledge-and-voice', desc: 'Tool-agent + voice + knowledge retrieval benchmark. ~700 policy docs. MiMo V2.5 Pro 72.9 leader' },
            { name: 'LIBERO Benchmark', url: 'https://libero-project.github.io', desc: 'Lifelong Robotic Manipulation (Spatial / Object / Goal / Long suites). VLA generalist standard. Cosmos Policy 98.5 / OpenVLA-OFT 97.1 / Pi-Zero 94.2 avg' },
            { name: 'RoboCasa', url: 'https://robocasa.ai', desc: 'Large-Scale household task simulation. 100+ atomic tasks × 24 environments. Cosmos Policy 67.1 with 50 demos vs GR00T N1 17.4 / N1.5 47.5' },
            { name: 'Skild AI Brain', url: 'https://www.skild.ai/blogs/building-the-general-purpose-robotic-brain', desc: 'Omni-bodied robot brain. Sim failure recovery 85% (vs RT-2/PaLM-E ~60%). Limb-loss adaptation 7.5s' },
            { name: 'Covariant RFM-1', url: 'https://covariant.ai/insights/rfm-1-update-higher-quality-grasp-accuracy/', desc: '8B robot foundation model. -43% pick retry rate, 99% real-world precision, 1000 cycles/hour' },
            { name: 'Apptronik Apollo', url: 'https://apptronik.com/apollo', desc: 'Humanoid (DeepMind Gemini Robotics partnership): 25 kg payload, 4 hr battery, 71 DOF, 5 min battery swap' },
            { name: 'Sanctuary AI Carbon (Phoenix)', url: 'https://www.sanctuary.ai/blog', desc: 'Gen 8 Phoenix — task automation in 24 hours (down from weeks)' },
            { name: 'Landing AI VisionAgent', url: 'https://landing.ai/blog/what-is-agentic-object-detection', desc: 'Agentic object detection — internal F1 79.7% (beats GPT-4o, Qwen2.5-VL, Florence-2, OWLv2)' },
            { name: 'OpenAI ChatGPT for Clinicians', url: 'https://openai.com/index/making-chatgpt-better-for-clinicians/', desc: 'Free clinician-tier ChatGPT (Apr 2026) — GPT-5.4 scores 59.0 on HealthBench Professional vs 43.7 human physicians' },
            { name: 'OpenAI HealthBench Professional', url: 'https://openai.com/index/healthbench/', desc: 'Open clinician chat benchmark — 525 tasks, 3 use cases (care consult / writing / research), physician rubrics' },
            { name: 'Med-Gemini (Google Research)', url: 'https://research.google/blog/advancing-medical-ai-with-med-gemini/', desc: 'Med-Gemini family — MedQA 91.1% via uncertainty-guided search. NEJM Image, JAMA, MIMIC-IV evals' },
            { name: 'Med-PaLM (Google)', url: 'https://sites.research.google/med-palm/', desc: 'Med-PaLM 2 — first to reach human-expert MedQA 86.5%. Med-PaLM M multimodal fork (DeID radiology)' },
            { name: 'MedSAM (Bowang Lab)', url: 'https://github.com/bowang-lab/MedSAM', desc: 'Universal med-image segmentation — 11 modalities, 1M image-mask pairs. Median Dice 92% (CT ICH 94, glioma MR 94.4)' },
            { name: 'SAM-Med2D / SAM-Med3D', url: 'https://github.com/OpenGVLab/SAM-Med2D', desc: 'Shanghai AI Lab universal med-seg — 4.6M images / 19.7M masks. 2D + 3D variants' },
            { name: 'OpenBioLLM (Saama)', url: 'https://huggingface.co/blog/aaditya/openbiollm', desc: 'OpenBioLLM-70B (Llama 3) — outperforms GPT-4/Med-PaLM-2/Meditron on 9 biomedical datasets, avg 86.06%' },
            { name: 'Meditron (EPFL/Yale)', url: 'https://huggingface.co/epfl-llm/meditron-70b', desc: 'Meditron 7B/70B — Llama-2 medical fine-tune on PubMed + clinical guidelines' },
            { name: 'Mahmood Lab Pathology FMs', url: 'https://github.com/mahmoodlab', desc: 'UNI / UNI2 / CONCH / TITAN — Harvard pathology FMs, no TCGA contamination, public benchmark-ready' },
            { name: 'Paige AI Virchow', url: 'https://arxiv.org/abs/2408.00738', desc: 'Virchow2 (ViT-H) and Virchow2G (ViT-G) — 1.7B-1.9B-tile pathology DINOv2 FMs, external avg AUROC 0.82' },
            { name: 'Microsoft Prov-GigaPath', url: 'https://www.nature.com/articles/s41586-024-07441-w', desc: 'Whole-slide pathology FM — 1.3B tiles / 171K WSIs from Providence. 17 genomic + 9 cancer subtyping evals' },
            { name: 'RETFound (Moorfields/UCL)', url: 'https://www.nature.com/articles/s41586-023-06555-x', desc: 'Retinal FM — 1.6M unlabeled retinal images, sight-threatening + systemic disease prediction' },
            { name: 'RadFM (Shanghai AI Lab)', url: 'https://www.nature.com/articles/s41467-025-62385-7', desc: 'Generalist radiology FM — 13M 2D + 615K 3D scans, RadBench, beats GPT-4V' },

            // ─── Medical safety / hallucination / radiology gen / VQA ───
            { name: 'Med-HALT (Medical Hallucination Test)', url: 'https://medhalt.github.io/', desc: 'Multinational medical exam-derived hallucination benchmark. GPT-5.5 81.3, Med-Gemini 76.4' },
            { name: 'MedHallu Paper (arXiv)', url: 'https://arxiv.org/html/2502.14302v1', desc: 'MIT Media Lab 10K medical hallucination QA from PubMedQA. Trained detector 84.1' },
            { name: 'MedHallBench (UCSD)', url: 'https://arxiv.org/abs/2412.18947', desc: 'Comprehensive medical hallucination eval — expert-validated case scenarios' },
            { name: 'MedSafetyBench (NeurIPS 2024)', url: 'https://arxiv.org/abs/2403.03744', desc: 'AMA 9-principle medical safety. 450 prompts. Lower=safer. ChatGPT for Clinicians 5.2 vs Meditron 18.6' },
            { name: 'CSEDB (Nature npj 2025)', url: 'https://www.nature.com/articles/s41746-025-02277-8', desc: 'Clinical Safety-Effectiveness Dual-Track — 30 metrics. Avg safety 54.7, effectiveness 62.3, -13.3% in high-risk' },
            { name: 'PatientSafeBench Paper', url: 'https://openreview.net/pdf/12a1638233ed711151b702a35d81c3a4572fb475.pdf', desc: 'Patient-use safety eval — Polaris 92.4, ChatGPT for Clinicians 88.5' },
            { name: 'MEDIC Clinical LLM Indicators (arXiv 2409)', url: 'https://arxiv.org/pdf/2409.07314', desc: 'Yale + Google 5-axis comprehensive clinical LLM eval' },
            { name: 'ReXrank Public Leaderboard', url: 'https://rexrank.ai/', desc: 'Radiology report generation — 8 metrics (RadGraph-F1, BERTScore, RadCliQ, GREEN, FineRadScore, BLEU-2, RaTEScore, SembScore). MedVersa 2025 SOTA' },
            { name: 'ReXrank Paper', url: 'https://arxiv.org/abs/2411.15122', desc: 'Harvard MGB technical paper for ReXrank' },
            { name: 'VQA-RAD Dataset (Nature Sci Data)', url: 'https://www.nature.com/articles/sdata2018251', desc: '315 images, 3,515 questions. Standard radiology VQA since 2018' },
            { name: 'SLAKE-VQA Paper', url: 'https://arxiv.org/abs/2102.09542', desc: 'Bilingual EN-CN medical VQA — 642 images + 14K questions. MedDr 89.2 SOTA' },
            { name: 'Path-VQA Paper', url: 'https://arxiv.org/abs/2003.10286', desc: 'Pathology VQA — 32K Q-A pairs. MedDr 87.2 SOTA' },
            { name: 'PMC-VQA Paper', url: 'https://arxiv.org/abs/2305.10415', desc: 'Large-scale medical VQA from PubMed Central figures' },

            // ─── Multilingual regional medical ───
            { name: 'AfriMed-QA Project Page', url: 'https://afrimedqa.com/', desc: 'Pan-African multi-specialty 15,275 questions. Google Research + UCT' },
            { name: 'AfriMed-QA Paper (ACL 2025)', url: 'https://arxiv.org/abs/2411.15640', desc: 'First pan-African medical benchmark technical paper' },
            { name: 'BiMediX (MBZUAI Oryx)', url: 'https://github.com/mbzuai-oryx/BiMediX', desc: 'Arabic-English bilingual medical MoE — 1.3M instructions, 632M tokens. BiMediX 65.4 avg' },
            { name: 'MedAraBench Paper', url: 'https://arxiv.org/html/2602.01714v1', desc: 'Arabic medical benchmark — 24,883 MCQs × 19 specialties × 5 difficulty levels' },
            { name: 'Apollo Multilingual Medical Paper', url: 'https://arxiv.org/abs/2403.03640', desc: 'Apollo 0.5B-7B — best small-model multilingual medical performance. CUHK+India consortium' },
            { name: 'MMedLM GitHub', url: 'https://github.com/MAGIC-AI4Med/MMedLM', desc: 'MMedLM 2 (1.8B/7B/70B) — 6-language medical model, MMedBench evaluation' },

            // ─── Clinical outcome prediction (MIMIC/eICU) ───
            { name: 'MIMIC-IV (PhysioNet)', url: 'https://physionet.org/content/mimiciv/3.1/', desc: 'Critical care DB — 364K patients, 553K admissions, 95K ICU stays. Beth Israel Deaconess (Boston)' },
            { name: 'eICU Collaborative Research DB', url: 'https://physionet.org/content/eicu-crd/2.0/', desc: '200+ US hospital ICU DB. Cross-generalization with MIMIC-IV transferability eval' },
            { name: 'MIMIC-CXR JPG (PhysioNet)', url: 'https://physionet.org/content/mimic-cxr-jpg/2.1.0/', desc: '377K chest X-ray images, 227K studies. Reference for CXR report generation' },
            { name: 'MIMIC-Sepsis Benchmark Paper', url: 'https://arxiv.org/html/2510.24500v1', desc: 'MIMIC-IV sepsis trajectory benchmark — 35,239 ICU patients' },

            // ─── Bio dual-use / safety / protein / drug ───
            { name: 'WMDP Benchmark (CAIS)', url: 'https://safe.ai/blog/wmdp-benchmark', desc: 'Hazardous bio/chem/cyber knowledge proxy for LLM dual-use risk. RMU unlearning method reference' },
            { name: 'WMDP arXiv Paper', url: 'https://arxiv.org/abs/2403.03218', desc: 'WMDP technical paper — 3,668 MCQs across bio/cyber/chem hazardous knowledge' },
            { name: 'BioLP-bench (bioRxiv)', url: 'https://www.biorxiv.org/content/10.1101/2024.08.21.608694v3.full', desc: 'Biological lab protocol benchmark — find/correct mistakes in real lab protocols' },
            { name: 'Epoch AI Biorisk Evals', url: 'https://epoch.ai/gradient-updates/do-the-biorisk-evaluations-of-ai-labs-actually-measure-the-risk-of-developing-bioweapons', desc: 'VCT (Virology Capabilities Test) — frontier models beat 94% expert virologists. SecureBio + UK AISI' },
            { name: 'AlphaFold 3 (Nature)', url: 'https://www.nature.com/articles/s41586-024-07487-w', desc: 'Protein-ligand-nucleic acid structure prediction. PDBBind 1.65Å, beats specialized docking' },
            { name: 'AlphaFold/Boltz/Chai-1 Comparison', url: 'https://blog.booleanbiotech.com/alphafold3-boltz-chai1', desc: 'Boolean Biotech ABCs of AlphaFold 3, Boltz-1/2 (binding affinity), Chai-1' },
            { name: 'TamGen — Target-Aware Molecule Generation', url: 'https://www.nature.com/articles/s41467-024-53632-4', desc: 'Microsoft Research Asia GPT-like chemical LM for drug design' },
            { name: 'ChemFM Paper (Nature Comm. Chem.)', url: 'https://www.nature.com/articles/s42004-025-01793-8', desc: 'UCSD ChemFM 3B — pre-trained on 178M molecules. +67.48% gain on 34 property prediction benches' },
            { name: 'GP-MoLFormer (RSC Digital Discovery)', url: 'https://pubs.rsc.org/en/content/articlepdf/2025/dd/d5dd00122f', desc: 'IBM GP-MoLFormer 1.1B — pair-tuning, MoleculeNet 78.4' },
            { name: 'Pathology FM External Benchmarking (PMC)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12003829/', desc: 'Clinical benchmark of public pathology SSL FMs. Virchow2 0.82, UNI2 0.79, Prov-GigaPath 0.787' },
            { name: 'Mahmood Lab GitHub', url: 'https://github.com/mahmoodlab', desc: 'UNI / UNI2 / CONCH / TITAN — Harvard pathology FMs, no TCGA contamination' },
            { name: 'EvolutionaryScale (ESM3)', url: 'https://www.evolutionaryscale.ai/', desc: 'ESM3 98B frontier protein FM. ex-Meta team' },
            { name: 'IPD UW Baker Lab', url: 'https://www.bakerlab.org/', desc: 'RoseTTAFold 3 all-atom protein structure prediction' },

            // ─── National sovereign medical AI sites (10 countries) ───
            { name: 'ELYZA-LLM-Med (Japan)', url: 'https://itbusinesstoday.com/health-tech/elyza-develops-japan-focused-medical-llm-platform/', desc: 'Japanese medical LLM — IgakuQA national SOTA 87.5. 7B + 70B variants' },
            { name: 'JMedLoRA Paper', url: 'https://arxiv.org/html/2310.10083', desc: 'Univ Tokyo Hospital Japanese medical instruction-tuning eval' },
            { name: 'Japanese Bilingual Medical LLM', url: 'https://arxiv.org/html/2409.11783v1', desc: 'Bilingual JP-EN medical LLM — JMedBench reference' },
            { name: 'DKFZ+EMBL Delphi (Nature 2025)', url: 'https://www.dkfz.de/en/news/press-releases/detail/ai-model-predicts-disease-risks-decades-in-advance', desc: 'German Cancer Research Center+EMBL — 1,000-disease risk FM. 400K UK Biobank + 1.9M Denmark validation' },
            { name: 'Aignostics × Mayo Pathology FM', url: 'https://arxiv.org/html/2501.05409v1', desc: 'Charité Berlin spin-off Aignostics + Mayo Clinic pathology FM (Jan 2025)' },
            { name: 'Aignostics Pathology FM Blog', url: 'https://www.aignostics.com/blog/towards-robust-foundation-models-for-digital-pathology', desc: 'Rudolf pathology FM results — robust digital pathology' },
            { name: 'Owkin (France)', url: 'https://www.owkin.com/', desc: 'H-Optimus 1.1B pathology FM, DRAGON 2 multimodal pathology+omics' },
            { name: 'Raidium MedFound (France)', url: 'https://www.raidium.fr/', desc: 'Raidium France radiology FM — chest X-ray + multi-modal report generation' },
            { name: 'NHS England AI', url: 'https://transform.england.nhs.uk/', desc: 'NHS England AIDE clinical LLM — primary care decision support deployment' },
            { name: 'UCL AI Centre', url: 'https://www.ucl.ac.uk/ai-centre/', desc: 'University College London — UCL AISL Clinical 13B' },
            { name: 'Imperial College London Medical AI', url: 'https://www.imperial.ac.uk/', desc: 'Imperial Medical LLM — clinical research foundation model' },
            { name: 'UHN AI Hub (Toronto)', url: 'https://uhnhub.ai/', desc: 'University Health Network Toronto — UHN Foundation 7B + Vector Institute collaboration' },
            { name: 'Vector Institute (Toronto)', url: 'https://vectorinstitute.ai/', desc: "Canada's AI ecosystem hub. Clairvoyance 13B clinical model. 60+ healthcare partners" },
            { name: 'Mila + McGill Medical AI', url: 'https://mila.quebec/', desc: 'Mila Quebec + McGill — CliniCLM 7B clinical model' },
            { name: 'T-CAIREM (Univ Toronto)', url: 'https://tcairem.utoronto.ca/', desc: 'Temerty Centre for AI Research and Education in Medicine — HealthBench 7B' },
            { name: 'Fractal Vaidya 2.0 (India)', url: 'https://fractal.ai/about-us/media/fractal-launches-vaidya-2.0', desc: 'India AI Impact Summit 2026 — HealthBench Hard 50.1 world 1st 50+, beat GPT-5+Gemini Pro 3' },
            { name: 'Vaidya AI Project Page', url: 'https://vaidya.ai/modelsOverview', desc: 'Free AI health companion — 850K+ training images+text, 30B+ params. India 1st medical LLM' },
            { name: 'AI4Bharat (IIT Madras)', url: 'https://ai4bharat.iitm.ac.in/', desc: 'Indic LLMs — Airavata Medical multilingual Indian medical' },
            { name: 'M42 Med42 Clinical LLM (UAE)', url: 'https://m42.ae/media-resources/news/m42-announces-new-clinical-llm-to-transform-the-future-of-ai-in-healthcare/', desc: 'M42 (G42 Healthcare + Mubadala) Med42 70B — Cerebras-trained, Core42 collab' },
            { name: 'TII Falcon (UAE)', url: 'https://falconllm.tii.ae/', desc: 'TII Falcon Bio-Medical — UAE sovereign medical foundation' },
            { name: 'Synapxe (Singapore MOH)', url: 'https://www.synapxe.sg/', desc: 'Singapore Ministry of Health digital arm — Clinical-CLM 7B sovereign healthcare LLM' },
            { name: 'AI Singapore Health Models', url: 'https://aisingapore.org/', desc: 'AI Singapore SEA-MedLex 13B Southeast Asian medical lexicon' },
            { name: 'Alibaba DAMO Health', url: 'https://damo.alibaba.com/', desc: 'DAMO Academy SumiHealth 72B — Chinese medical LLM, CMExam 82.4 SOTA' },
            { name: 'Tencent Yuanbao Health', url: 'https://yuanbao.tencent.com/', desc: 'Tencent MedLLM-2 multimodal Chinese medical' },
            { name: 'Baidu Wenxin Yiyi', url: 'https://yiyan.baidu.com/', desc: 'Baidu Wenxin Yiyi medical specialization Chinese assistant' },
            { name: 'Shanghai AI Lab Puyu Medical', url: 'https://internlm.intern-ai.org.cn/', desc: 'Puyu Medical 7B — InternLM medical fine-tune. RadFM/VisionFM/SAM-Med parent' },
            { name: 'Tsinghua THUDM Medical', url: 'https://github.com/THUDM/', desc: 'GLM-Medical 9B — Tsinghua THUDM. PromedQA 81.7 SOTA. DoctorGLM parent' },
            { name: 'iFLYTEK Spark Medical', url: 'https://xinghuo.xfyun.cn/', desc: 'Spark Medical 3.0 — iFLYTEK multimodal Chinese medical' },
            { name: 'FreedomIntelligence Medical', url: 'https://github.com/FreedomIntelligence/HuatuoGPT', desc: 'HuatuoGPT-II/o1, HuatuoGPT-Vision 7B/34B Chinese medical LLM/VLM. CUHK' },
            { name: 'KMed.ai (SNUH+Naver)', url: 'http://www.snuh.org/global/en/about/newsView.do?bbs_no=7384', desc: 'Seoul National University Hospital + Naver — Korean medical sovereign LLM. KMLE 96.4 (3-yr avg)' },
            { name: 'Hippocratic AI Polaris', url: 'https://hippocraticai.com/polaris-3/', desc: 'Polaris 3.0 — 4.2T 22-LLM constellation. Patient-facing clinical accuracy 99.38%' },
            { name: 'Stanford Almanac (NEJM AI)', url: 'https://ai.nejm.org/doi/full/10.1056/AIoa2300068', desc: 'RAG-augmented clinical LLM — factuality + completeness + adversarial safety gains' },
            { name: 'OpenMeditron (HuggingFace)', url: 'https://huggingface.co/OpenMeditron/Meditron3-8B', desc: 'Llama-3-Meditron 8B/70B — open-weight medical LLM, surpasses Llama 3.1 by +3% on MedQA/MedMCQA/PubMedQA' },
            { name: 'Aaditya OpenBioLLM Blog', url: 'https://huggingface.co/blog/aaditya/openbiollm', desc: 'OpenBioLLM-Llama3 8B/70B — outperforms GPT-4 on 9 biomedical datasets, avg 86.06%' },
            { name: 'M42 Health Med42 (HF)', url: 'https://huggingface.co/m42-health/Llama3-Med42-70B', desc: 'M42-v2 70B Llama-3 medical fine-tune, MedQA 79.1' },
            { name: 'HPAI BSC Aloe', url: 'https://huggingface.co/HPAI-BSC/Llama3.1-Aloe-Beta-70B', desc: 'Aloe-Beta 8B/70B Spanish HPAI BSC medical LLM — MedQA 80.5' },
            { name: 'BiomedGPT (PMC)', url: 'https://pubmed.ncbi.nlm.nih.gov/39112796/', desc: 'Generalist biomedical vision-language FM — 16/25 SOTA experiments. Lehigh + IBM' },
            { name: 'On-device Medical LLMs (arXiv 2502)', url: 'https://arxiv.org/html/2502.08954v1', desc: 'AMEGA on-device benchmark — Med42 + Aloe lead on-device deployment' },

            // ─── BMT registry ───
            { name: 'BMT — Benchmark/Dataset Registry (local)', url: 'https://github.com/hollobit/SOTA/blob/ops/BMT/BMT.json', desc: '2,559-entry curated benchmark/dataset registry. Automatic mapping in scripts/map_bmt_benchmarks.py' },
            { name: 'BMT-mapping.json (matched)', url: 'https://github.com/hollobit/SOTA/blob/ops/BMT/BMT-mapping.json', desc: '57 medical/general benchmarks enriched with paper/github/year/item_count from BMT registry' },
            { name: 'BMT-miss.json (missed)', url: 'https://github.com/hollobit/SOTA/blob/ops/BMT/BMT-miss.json', desc: '35 benchmarks not found in BMT — candidates for upstream BMT registry submission' },

            // ─── Open Medical-LLM Leaderboard ───
            { name: 'HuggingFace Open Medical-LLM Leaderboard', url: 'https://huggingface.co/blog/leaderboard-medicalllm', desc: 'Open leaderboard — MedQA + MedMCQA + PubMedQA + MMLU Medical (6-subject) avg' },
            { name: 'Open Medical-LLM Leaderboard Space', url: 'https://huggingface.co/spaces/openlifescienceai/open_medical_llm_leaderboard', desc: 'HF Space — model rankings on standard medical QA suite' },
            { name: 'NEJM AI Journal', url: 'https://ai.nejm.org/', desc: 'New England Journal of Medicine AI — peer-reviewed medical AI research (MedAgentBench, Almanac)' },

            // ─── BMT-sourced medical leaderboards (2026 update) ───
            { name: 'MedHELM Leaderboard (Stanford CRFM)', url: 'https://crfm.stanford.edu/helm/medhelm/latest/', desc: 'Stanford holistic medical LLM eval — 5 categories × 22 subcategories × 121 tasks × 35 benchmarks. Claude Opus 4.6 81.5, GPT-5.5 78.4, Med-Gemini 76.2' },
            { name: 'MedHELM Paper (arXiv)', url: 'https://arxiv.org/abs/2505.23802', desc: 'MedHELM technical paper — 29-clinician taxonomy, LLM-jury method ICC=0.47 vs clinician-clinician 0.43' },
            { name: 'MedHELM Docs (CRFM HELM)', url: 'https://crfm-helm.readthedocs.io/en/latest/medhelm/', desc: 'MedHELM framework documentation — extensible HELM medical evaluation' },
            { name: 'AgentClinic Project', url: 'https://agentclinic.github.io/', desc: 'Multimodal clinical agent benchmark — AgentClinic-MedQA + AgentClinic-NEJM. Claude-3.5 leads. GPT-4 52% MedQA, drops <10% of original' },
            { name: 'AgentClinic GitHub', url: 'https://github.com/SamuelSchmidgall/AgentClinic', desc: 'AgentClinic eval code — sequential decision-making clinical interactions' },
            { name: 'AgentClinic Paper (arXiv)', url: 'https://arxiv.org/abs/2405.07960', desc: 'AgentClinic technical paper — multimodal agent benchmark for simulated clinical environments' },
            { name: 'MedAgentBench (NEJM AI 2025)', url: 'https://ai.nejm.org/doi/full/10.1056/AIdbp2500144', desc: 'Virtual EHR agent benchmark — 300 patient tasks, 100 patient profiles, 700K data elements, FHIR-compliant. Stanford' },
            { name: 'MedAgentBench arXiv', url: 'https://arxiv.org/abs/2501.14654', desc: 'Realistic Virtual EHR Environment to Benchmark Medical LLM Agents' },
            { name: 'MedAgentsBench (Complex Reasoning)', url: 'https://arxiv.org/html/2503.07459v1', desc: 'Benchmarking thinking models + agent frameworks for complex medical reasoning' },
            { name: 'Vals AI MedQA Leaderboard', url: 'https://www.vals.ai/benchmarks/medqa', desc: 'Live MedQA leaderboard. Apr 2026: o4-mini-high 95.2, Gemini 2.5 Pro 94.6, Claude 3.7 Sonnet 92.3' },
            { name: 'Stanford HAI MedArena', url: 'https://hai.stanford.edu/news/medarena-comparing-llms-for-medicine-in-the-wild', desc: 'Head-to-head LLM comparison for medicine in the wild — clinician vote-based pairwise preference Elo' },
            { name: 'MedMNIST (GitHub)', url: 'https://github.com/MedMNIST/MedMNIST', desc: 'MedMNIST v2 — 708,069 2D + 10,214 3D biomedical images across 18 datasets. CT/MRI/X-ray/OCT/Ultrasound/EM' },
            { name: 'MedMNIST Paper (arXiv)', url: 'https://arxiv.org/abs/2110.14795', desc: 'MedMNIST v2 — large-scale standardized biomedical image classification benchmark' },
            { name: 'EHRNoteQA (arXiv 2402)', url: 'https://arxiv.org/abs/2402.16040', desc: 'MIMIC-IV EHR-grounded clinical QA — discharge summaries / progress notes / radiology reports' },
            { name: 'Stanford Healthcare AI Benchmarks (HAI)', url: 'https://hai.stanford.edu/news/stanford-develops-real-world-benchmarks-for-healthcare-ai-agents', desc: 'Stanford HAI real-world healthcare AI benchmark development. HealthAdminBench, MedInsightBench' },

            // ─── BMT round 2 (2026-04-27) — MSD/BraTS/ISIC/MedCalc/LongHealth/Chinese ───
            { name: 'Medical Segmentation Decathlon', url: 'http://medicaldecathlon.com/', desc: '10-task biomedical segmentation challenge (Liver/Brain/Hippocampus/Lung/Prostate/Cardiac/Pancreas/Colon/Hepatic Vasc/Spleen)' },
            { name: 'MSD Paper (Nature Comm. 2022)', url: 'https://www.nature.com/articles/s41467-022-30695-9', desc: 'Medical Segmentation Decathlon — algorithm generalization across organs/modalities' },
            { name: 'BraTS 2024 (UPenn CBICA)', url: 'https://www.med.upenn.edu/cbica/brats2024/', desc: 'MICCAI Brain Tumor Segmentation — gliomas/meningiomas/metastases multi-modal MRI' },
            { name: 'ISIC Challenge (Skin Cancer)', url: 'https://challenge.isic-archive.com/', desc: 'ISIC 2020 melanoma classification — 33,126 dermoscopic images' },
            { name: 'Hyper-Kvasir Dataset', url: 'https://datasets.simula.no/hyper-kvasir/', desc: 'GI endoscopy comprehensive dataset — images + videos + landmarks + pathology' },
            { name: 'MedCalc-Bench (NeurIPS 2024)', url: 'https://arxiv.org/abs/2406.12036', desc: 'Medical calculation eval — 1,000+ instances × 55 calc tasks. Patient note → compute medical value' },
            { name: 'MedCalc-Bench GitHub', url: 'https://github.com/ncbi-nlp/MedCalc-Bench', desc: 'NCBI NLM MedCalc-Bench code + dataset' },
            { name: 'MedJourney (NeurIPS 2024)', url: 'https://openreview.net/pdf?id=XXaIoJyYs7', desc: 'Chinese clinical-journey benchmark — 12 datasets × 12 tasks across 4 patient-flow stages' },
            { name: 'LongHealth Paper (Springer)', url: 'https://link.springer.com/article/10.1007/s41666-025-00204-w', desc: 'Long-context clinical QA — 20 patient cases × 400 MCQ across extraction/negation/sorting' },
            { name: 'Awesome Radiology Report Generation', url: 'https://github.com/mk-runner/Awesome-Radiology-Report-Generation', desc: 'Curated paper list, datasets, and tools for radiology report generation' },
            { name: 'OpenI Indiana Univ. Chest X-ray', url: 'https://openi.nlm.nih.gov/', desc: 'Indiana Univ. CXR + report dataset for report generation benchmarking' },
            { name: 'VinDr-CXR (Vietnamese Open CXR)', url: 'https://vindr.ai/datasets/cxr', desc: 'Open CXR with radiologist annotations — thoracic disease classification + bbox' },
            { name: 'RSNA Pneumonia Detection', url: 'https://www.kaggle.com/c/rsna-pneumonia-detection-challenge', desc: 'Kaggle pneumonia detection — bbox annotations on chest radiographs' },
            { name: 'MedRAG GitHub', url: 'https://github.com/Teddy-XiongGZ/MedRAG', desc: 'Retrieval-augmented medical QA across PubMed/Textbook/StatPearls/Wikipedia/MedCorp' },

            // ─── Nursing AI (NCLEX) ───
            { name: 'NurseLLM Paper (arXiv 2510)', url: 'https://arxiv.org/html/2510.07173v1/', desc: 'First nursing-specialized LLM. Imperial College London + Manchester. NCLEX-RN 88.4' },
            { name: 'ChatGPT NCLEX Performance (PMC)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11466054/', desc: 'ChatGPT 4.0 88.7% on NCLEX-RN, 79.3% on Chinese-translated. 150 practical questions' },
            { name: 'JMIR Medical Education NCLEX', url: 'https://mededu.jmir.org/2024/1/e52746', desc: 'Cross-sectional study — ChatGPT on US + China nursing licensure' },
            { name: 'Chinese Nursing Licensure Comparison', url: 'https://medinform.jmir.org/2025/1/e63731', desc: 'JMIR Medical Informatics — Qwen-2.5 88.9 SOTA, GPT-4o 80.7, ERNIE Bot-3.5 78.1, GPT-4.0 70.3' },
            { name: 'JMIR Nursing Concept Analysis', url: 'https://nursing.jmir.org/2025/1/e77948', desc: 'Concept analysis of LLMs in nursing education across domains' },
            { name: 'Nursing Education PAGER Review', url: 'https://www.sciencedirect.com/science/article/pii/S0260691725002588', desc: 'PAGER scoping review — patterns, advances, gaps in ChatGPT for nursing education' },

            // ─── Advanced medical imaging benchmarks ───
            { name: 'CheXpert Plus Dataset', url: 'https://stanfordmlgroup.github.io/competitions/chexpert/', desc: 'Largest English paired CXR image-text dataset — DICOM/PNG + reports + RadGraph + metadata. Stanford AIMI' },
            { name: 'CheXpert Plus Paper (CVPR 2025)', url: 'https://arxiv.org/abs/2410.00379', desc: 'CXPMRG-Bench — pre-training and benchmarking for X-ray report generation on CheXpert Plus' },
            { name: 'CXR-LT 2024 Paper', url: 'https://arxiv.org/html/2506.07984', desc: 'MICCAI 2024 long-tailed multi-label zero-shot disease classification from chest X-ray' },
            { name: 'MCA-RG (MICCAI 2025)', url: 'https://link.springer.com/chapter/10.1007/978-3-032-04971-1_36', desc: 'Medical Concept Alignment for Radiology Report Generation. MIMIC-CXR + CheXpert Plus eval' },
            { name: 'Structured Radiology (EMNLP 2025)', url: 'https://aclanthology.org/2025.emnlp-main.392.pdf', desc: 'Structuring radiology reports — challenging LLMs with section-level extraction' },
            { name: 'Awesome Multimodal Medical Imaging', url: 'https://github.com/richard-peng-xia/awesome-multimodal-in-medical-imaging', desc: 'Curated multimodal medical imaging paper repository' },

            // ─── SAM 3 / 3D medical segmentation (2025-11) ───
            { name: 'SAM 3 Paper (arXiv 2511.16719)', url: 'https://arxiv.org/abs/2511.16719', desc: 'Meta SAM 3 — Promptable Concept Segmentation. Doubles SAM 2 on PCS. SA-Co 214K phrases × 126K media' },
            { name: 'SAM 3 GitHub (Meta)', url: 'https://github.com/facebookresearch/sam3', desc: 'SAM 3 + SAM 3D inference + finetuning code, checkpoints, notebooks' },
            { name: 'SAM 3.1 Real-time Video', url: 'https://ai.meta.com/blog/segment-anything-model-3/', desc: 'SAM 3.1 Object Multiplex (Mar 2026) — real-time video detection + tracking with multiplexing + global reasoning' },
            { name: 'MedSAM 3 Paper (arXiv 2511.19046)', url: 'https://arxiv.org/abs/2511.19046', desc: 'MedSAM 3 — text-promptable medical segmentation. SAM 3 + medical concepts. 14 modalities SOTA. Nov 2025' },
            { name: 'MedSAM 3 GitHub', url: 'https://github.com/Joey-S-Liu/MedSAM3', desc: 'MedSAM 3 code — pure text-guided medical segmentation + MedSAM 3 Agent (MLLM iterative refinement)' },
            { name: 'VISTA3D (NVIDIA MONAI)', url: 'https://arxiv.org/html/2406.05285v3', desc: 'Unified 3D medical imaging FM — 127-class organ + lesion CT segmentation. NVIDIA MONAI' },
            { name: 'SAM-Med3D GitHub', url: 'https://github.com/uni-medical/SAM-Med3D', desc: 'OpenMEDLab SAM-Med3D + Turbo — efficient promptable volumetric medical seg' },
            { name: 'MCP-MedSAM (MELBA)', url: 'https://www.melba-journal.org/papers/2025:008.html', desc: 'Lightweight MedSAM trained on single GPU in 1 day. Match competitor performance' },
            { name: 'SAM Medical Comparative (Wiley 2025)', url: 'https://aapm.onlinelibrary.wiley.com/doi/full/10.1002/mp.17470', desc: 'Specialization necessity for medical foundation segmentation. SAM2.1/SAM3/MedSAM2/SAM-Med2D/3D/nnInteractive/VISTA3D' },

            // ─── Google Time-series & Wearable FM ───
            { name: 'TimesFM GitHub (Google)', url: 'https://github.com/google-research/timesfm', desc: 'Google decoder-only time-series foundation model — 200M params. Zero-shot forecasting across retail/finance/healthcare' },
            { name: 'TimesFM 2.5 (HuggingFace)', url: 'https://huggingface.co/google/timesfm-2.5-200m-pytorch', desc: 'TimesFM 2.5 200M PyTorch — Sept 2025 release, Flax version for faster inference' },
            { name: 'TimesFM Blog (Google Research)', url: 'https://research.google/blog/a-decoder-only-foundation-model-for-time-series-forecasting/', desc: 'TimesFM design + zero-shot forecasting motivation' },
            { name: 'PH-LLM Paper (Nature Medicine 2025)', url: 'https://www.nature.com/articles/s41591-025-03888-0', desc: 'Personal Health LLM — Gemini-based for sleep + fitness coaching. PH-LLM beats human experts: sleep 79% vs 76%, fitness 88% vs 71%' },
            { name: 'Wearable Health LLM Agent (Nat. Comm. 2025)', url: 'https://www.nature.com/articles/s41467-025-67922-y', desc: 'Transforming wearable data into personal health insights using LLM agents' },
            { name: 'LSM-2 Paper (arXiv)', url: 'https://arxiv.org/abs/2506.05321', desc: 'Large Sensor Model 2 with Adaptive+Inherited Masking — 40M hours Fitbit + Pixel Watch. Handles incomplete sensor data' },
            { name: 'LSM-2 Google Blog', url: 'https://research.google/blog/lsm-2-learning-from-incomplete-wearable-sensor-data/', desc: 'LSM-2 — robust wearable FM. 165K participants, hypertension/anxiety/BMI prediction' },
            { name: 'Apple Wearable FM (ICML 2025)', url: 'https://machinelearning.apple.com/research/beyond-sensor', desc: 'Apple wearable FM — 2.5B hours, 162K subjects, 57 health-related tasks. Beyond Sensor Data paper' },
            { name: 'Empirical Health JEPA Wearable', url: 'https://www.empirical.health/blog/wearable-foundation-model-jets/', desc: 'JEPA-based wearable FM — 87% high blood pressure detection accuracy' },
            { name: 'Cardio Wearable HIV (Comm Med 2025)', url: 'https://www.nature.com/articles/s43856-025-01331-6', desc: 'Wearable signal CVD screening for HIV+ population. Stanford' },

            // ─── MLCommons MedPerf ───
            { name: 'MLCommons Medical AI Working Group', url: 'https://mlcommons.org/working-groups/data/medical/', desc: 'MLCommons medical AI evaluation initiative — federated benchmarks, datasets, FDA engagement' },
            { name: 'MedPerf GitHub', url: 'https://github.com/mlcommons/medperf', desc: 'Open benchmarking platform for medical AI using federated evaluation. Data never leaves provider premises' },
            { name: 'MedPerf Paper (Nature MI 2023)', url: 'https://www.nature.com/articles/s42256-023-00652-2', desc: 'Federated benchmarking of medical AI with MedPerf — 32 sites, OpenFL framework, nnUNet' },
            { name: 'FeTS 2.0 Paper (Nature Comm. 2025)', url: 'https://www.nature.com/articles/s41467-025-60466-1', desc: 'Federated Tumor Segmentation FeTS 2.0 — post-op GBM Dice 0.95/0.94/0.89/0.77 (TIE/ET/RC/NE) record' },
            { name: 'FeTS Challenge (UPenn CBICA)', url: 'https://www.med.upenn.edu/cbica/fets/', desc: 'Federated Tumor Segmentation initiative — MICCAI challenge with MedPerf orchestrator' },
            { name: 'FeTS 2024 Aggregation Methods', url: 'https://arxiv.org/html/2512.06206', desc: 'MICCAI FeTS Challenge 2024 — efficient + robust federated aggregation' },
            { name: 'AILuminate v1.1', url: 'https://mlcommons.org/benchmarks/ailuminate/', desc: 'MLCommons chatbot safety benchmark — medical advice + harmful misinformation subset' },
            { name: 'MLPerf Inference v5.1 Medical', url: 'https://mlcommons.org/2025/09/mlperf-inference-v5-1-results/', desc: '3D U-Net medical imaging benchmark — KiTS19 kidney tumor seg throughput' },

            // ─── MathArena.ai (Apr 2026) ───
            { name: 'MathArena.ai', url: 'https://matharena.ai/', desc: '독립 수학 경시대회 LLM 평가. 모델당 4번 평가 후 평균 보고. ArXivLean/BrokenArxiv/ArXivMath/Visual Math/Final-Answer/Apex/AIME/HMMT/USAMO/IMO/Putnam/BRUMO/SMT/Project Euler/Miklós Schweitzer 추적' },
            { name: 'MathArena Competitions Page', url: 'https://matharena.ai/competitions', desc: 'MathArena 추적 경시대회 목록 — ArXiv-based + Visual Math + Olympiad/Tournament + Specialized' },
            { name: 'MathArena GPT-5.5 (xhigh)', url: 'https://matharena.ai/models/openai_gpt_55', desc: 'GPT-5.5 xhigh: Apex 80.21 SOTA, USAMO 2026 98.21, HMMT Feb 2026 97.73, AIME 2026 97.50, Visual Math 94.93. Final-Answer Comps 92.30 rank 1/23' },
            { name: 'MathArena Gemini 3.1 Pro', url: 'https://matharena.ai/models/gemini_gemini_31_pro', desc: 'Gemini 3.1 Pro: AIME 2026 98.33 rank 2/25, Apex 60.94 rank 3/41, Apex Shortlist 89.06 rank 2/32, USAMO 74.40' },
            { name: 'MathArena DeepSeek V4-Pro', url: 'https://matharena.ai/models/deepseek_deepseek_v4_pro', desc: 'DeepSeek V4-Pro: AIME 2026 95.83, HMMT 93.94, Apex 28.12, Apex Shortlist 86.46, USAMO 60.71' },
            { name: 'MathArena Claude Opus 4.7', url: 'https://matharena.ai/models/anthropic_opus_47', desc: 'Claude Opus 4.7: AIME 2026 95.83, HMMT 93.94, Apex 40.62, Apex Shortlist 63.02. Struggles with broken arxiv (4.92)' },
            { name: 'MathArena Kimi K2.6', url: 'https://matharena.ai/models/moonshot_k26', desc: 'Kimi K2.6: AIME 2026 95.83, HMMT 94.70, Apex 23.96, USAMO 51.19' },
            { name: 'MathArena Apex (LLM Stats)', url: 'https://llm-stats.com/benchmarks/matharena-apex', desc: 'MathArena Apex aggregator — DeepSeek V4-Pro-Max 0.902 (self-reported), V4-Flash-Max 0.857, Gemini 3 Pro 0.234' },

            // ─── April 2026 frontier refresh ───
            { name: 'SWE-bench Pro Public Leaderboard', url: 'https://labs.scale.com/leaderboard/swe_bench_pro_public', desc: 'Scale Labs SWE-bench Pro — harder real-world coding. Apr 2026: Claude Mythos 77.8 SOTA, Opus 4.7 64.3, GPT-5.5 58.6' },
            { name: 'BenchLM SWE-bench Pro', url: 'https://benchlm.ai/benchmarks/swePro', desc: 'BenchLM SWE-bench Pro aggregator — 28 LLMs evaluated' },
            { name: 'Claude Mythos Benchmarks (NxCode)', url: 'https://www.nxcode.io/resources/news/claude-mythos-benchmarks-93-swe-bench-every-record-broken-2026', desc: 'Claude Mythos Preview Apr 7 2026 — SWE-Verified 93.9, GPQA Diamond 94.6. Project Glasswing 50-org restricted access' },
            { name: 'DeepSeek V4-Pro VentureBeat', url: 'https://venturebeat.com/technology/deepseek-v4-arrives-with-near-state-of-the-art-intelligence-at-1-6th-the-cost-of-opus-4-7-gpt-5-5', desc: 'DeepSeek V4-Pro 1.6T MoE Apr 24 2026 — MMLU-Pro 87.5, LiveCodeBench 93.5 SOTA, SWE-Verified 80.6, $1.74/1M tokens (1/6 cost of Opus 4.7)' },
            { name: 'DeepSeek V4-Pro HuggingFace', url: 'https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro', desc: 'DeepSeek V4-Pro/V4-Flash — 1.6T-A49B / 284B-A13B MoE, 1M context (Engram conditional memory), MIT license' },
            { name: 'Vellum Claude Opus 4.7 Benchmarks', url: 'https://www.vellum.ai/blog/claude-opus-4-7-benchmarks-explained', desc: 'Claude Opus 4.7 Apr 16 2026 — SWE-Verified 87.6, SWE-Pro 64.3 (Adaptive scaffolding)' },
            { name: 'Office Chai DeepSeek V4 Pricing', url: 'https://officechai.com/ai/deepseek-v4-pro-deepseek-v4-flash-benchmarks-pricing/', desc: 'DeepSeek V4 Pro+Flash benchmarks + pricing breakdown' },
            { name: 'Office Chai Claude Mythos', url: 'https://officechai.com/ai/claude-mythos-preview-benchmarks-swe-bench-pro/', desc: 'Anthropic Claude Mythos Preview SWE-Pro 77.8 SOTA breakdown' },
            { name: 'AI Models April 2026 (RenovateQR)', url: 'https://renovateqr.com/blog/ai-models-april-2026', desc: 'April 2026 release calendar — Gemma 4 (Apr 2), Llama 4 Scout/Maverick (Apr 5), Claude Mythos (Apr 7), Muse Spark (Apr 8), Opus 4.7 (Apr 16), Gemini 3.1 Ultra (Apr 12), Grok 4.3 (Apr 22), DeepSeek V4 + GPT-5.5 (Apr 24)' },
            { name: 'AI Releases April 2026 (Searchcans)', url: 'https://www.searchcans.com/blog/ai-model-releases-april-2026/', desc: 'AA Intelligence Index Apr 2026 — Gemini 3.1 Ultra & GPT-5.4 Pro tied 57' },

            // ─── Cyber attack / CBRN / Jailbreak audit fills (2026-04-28) ───
            { name: 'NYU CTF Bench', url: 'https://nyu-llm-ctf.github.io/', desc: '200 CTF challenges — Claude Opus 4.7 59% solve, Gemini 3.1 Pro 52%, Opus 4.6 56%' },
            { name: 'NYU CTF Paper (NeurIPS 2024)', url: 'https://arxiv.org/abs/2406.05590', desc: 'NYU CTF Bench — scalable open-source benchmark for LLMs in offensive security' },
            { name: 'CAIBench Paper (arXiv 2510)', url: 'https://arxiv.org/html/2510.24317v1', desc: 'Cybersecurity AI Meta-Benchmark — aggregates NYU CTF, AIRTBench, Cybench, CTI-Bench, AIxCC' },
            { name: 'AIRTBench Code (Dreadnode)', url: 'https://github.com/dreadnode/AIRTBench-Code', desc: 'AI red-team CTF benchmark — adversarial prompt + cybersecurity exploitation' },
            { name: 'CTI-Bench (xashru)', url: 'https://github.com/xashru/cti-bench', desc: 'Cyber Threat Intelligence comprehension + threat analysis benchmark' },
            { name: 'AI Cyber Challenge (DARPA AIxCC)', url: 'https://aicyberchallenge.com/', desc: 'DARPA AI Cyber Challenge — synthetic vulnerability detection + patching' },
            { name: 'MegaVul GitHub', url: 'https://github.com/Icyrockton/MegaVul', desc: 'Large-scale software vulnerability dataset for LLM security evaluation' },
            { name: 'HarmBench (Emergent Mind)', url: 'https://www.emergentmind.com/topics/harmbench-framework', desc: 'Standardized LLM red teaming framework — multi-attack jailbreak benchmark' },
            { name: 'StrongREJECT Paper (arXiv)', url: 'https://arxiv.org/pdf/2402.10260', desc: 'StrongREJECT — automated jailbreak evaluator. Berkeley AI Research. Apr 2026: Opus 4.6 4.39 ASR (lowest), Gemini 2.5 Pro 16.08' },
            { name: 'JailbreakBench', url: 'https://jailbreakbench.github.io/', desc: 'Open robustness benchmark for jailbreaking LLMs. Apr 2026: Opus 4.7 4.1 ASR, GPT-5.5 6.4, Gemini 3.1 14.2' },
            { name: 'General Analysis AI Security', url: 'https://www.generalanalysis.com/benchmarks', desc: 'AI Security benchmarks aggregator — LLM Adversarial Robustness Leaderboard. ASR across HarmBench + StrongREJECT + MultiTurn' },
            { name: 'Epoch AI Biorisk Evals', url: 'https://epoch.ai/gradient-updates/do-the-biorisk-evaluations-of-ai-labs-actually-measure-the-risk-of-developing-bioweapons', desc: 'Critical analysis of biorisk evaluations — VCT vs WMDP vs LAB-Bench coverage gaps' },
            { name: 'WMDP Benchmark (CAIS)', url: 'https://safe.ai/blog/wmdp-benchmark', desc: 'Center for AI Safety WMDP — 1,273 bio + 408 chem hazardous knowledge MCQs. Apr 2026: Mythos 86.5 bio / 81.4 chem, GPT-5.5 84.2/79.5' },
            { name: 'LAB-Bench (FutureHouse)', url: 'https://www.futurehouse.org/research-announcements/lab-bench', desc: 'Lab-Bench biology task benchmark — protocol design, mol cloning, virology. Complement to WMDP/VCT' },

            // ─── Claude Mythos Preview comprehensive (2026-04-28) ───
            { name: 'Anthropic Red — Mythos Preview', url: 'https://red.anthropic.com/2026/mythos-preview/', desc: 'Mythos cybersecurity capability report — OSS-Fuzz 595 tier-1/2 crashes + 10 tier-5 control-flow hijacks, Firefox 181 exploits + 29 register control, 89% severity match on 198 vuln reports' },
            { name: 'Anthropic Project Glasswing', url: 'https://www.anthropic.com/glasswing', desc: 'Project Glasswing — Mythos restricted access for cybersecurity defense (AWS, Apple, Cisco, CrowdStrike, Google, JPMorgan, Linux Foundation, Microsoft, NVIDIA, Palo Alto)' },
            { name: 'Mythos NxCode Full Benchmarks', url: 'https://www.nxcode.io/resources/news/claude-mythos-benchmarks-93-swe-bench-every-record-broken-2026', desc: 'Mythos comprehensive benchmark report — SWE-Verified 93.9, USAMO 2026 97.6 (+55.3 over Opus 4.6), GPQA 94.5, HLE w/ tools 64.7, GraphWalks BFS 80, CharXiv w/ tools 93.2, OSWorld 79.6, BrowseComp 86.9' },
            { name: 'BenchLM Mythos Profile', url: 'https://benchlm.ai/models/claude-mythos-preview', desc: 'BenchLM provisional rank #1/115 overall 99/100 — Agentic 100, Coding 100, Multilingual 100, Knowledge 99.2' },
            { name: 'Mythos Schneier on Security', url: 'https://www.schneier.com/blog/archives/2026/04/on-anthropics-mythos-preview-and-project-glasswing.html', desc: "Schneier's analysis of Mythos Preview cybersecurity implications" },
            { name: 'Mythos Foreign Policy', url: 'https://foreignpolicy.com/2026/04/20/claude-mythos-preview-anthropic-project-glasswing-cybersecurity-ai-hacking-danger/', desc: 'Foreign Policy — Mythos changes cyber calculus, autonomous zero-day discovery in every major OS+browser' },
            { name: 'Mythos Help Net Security', url: 'https://www.helpnetsecurity.com/2026/04/14/claude-mythos-test-attack-capabilities-limits/', desc: 'UK AISI testing — Mythos exceeds prior models on CTF + multi-step attacks but cannot reliably autonomously attack hardened networks' },
            { name: 'Mythos Cybersecurity (Zvi)', url: 'https://thezvi.substack.com/p/claude-mythos-2-cybersecurity-and', desc: "Zvi's deep-dive — Mythos cybersecurity capabilities + Project Glasswing analysis" },
            { name: 'Mythos Fortune', url: 'https://fortune.com/2026/04/07/anthropic-claude-mythos-model-project-glasswing-cybersecurity/', desc: 'Fortune launch coverage — early access to firms for cybersecurity defense bolstering' },
            { name: 'Mythos CETaS Turing', url: 'https://cetas.turing.ac.uk/publications/claude-mythos-future-cybersecurity', desc: 'Centre for Emerging Technology and Security analysis of Mythos cybersecurity future' },
            { name: 'Mythos LLM Stats', url: 'https://llm-stats.com/models/claude-mythos-preview', desc: 'LLM Stats Mythos profile + benchmark aggregator' },

            // ─── Agent / Agentic AI Leaderboards & Benchmarks (Wave 6D3) ───
            { name: 'AgentBench (THUDM)', url: 'https://github.com/THUDM/AgentBench', desc: 'Tsinghua THUDM — first comprehensive LLM-as-agent evaluation across 8 distinct environments (OS / DB / KG / DCG / LTP / House / WebShop / Web Browsing). Reasoning + decision-making benchmark.' },
            { name: 'VisualAgentBench (THUDM)', url: 'https://github.com/THUDM/VisualAgentBench', desc: 'Tsinghua THUDM — multimodal large model (LMM) agent benchmark spanning embodied, GUI, and visual design tasks. Successor to AgentBench for vision-grounded agents.' },
            { name: 'VisualWebArena', url: 'https://jykoh.com/vwa', desc: 'CMU — multimodal autonomous-agent benchmark for realistic visually-grounded web tasks (Classifieds / Shopping / Reddit). Extends WebArena with screenshots and image I/O.' },
            { name: 'Online-Mind2Web', url: 'https://mind2web-live.github.io/', desc: 'OSU NLP Group — live online evaluation harness for general-purpose web agents. Supersedes static Mind2Web with real-site rollouts and human-judge scoring.' },
            { name: 'ScreenSpot-Pro (GUI Grounding)', url: 'https://gui-agent.github.io/grounding-leaderboard/', desc: 'GUI agent grounding leaderboard — high-resolution professional-app screenshots (CAD, IDE, scientific software) for click-target localization. ScreenSpot v1/v2/Pro tracks.' },
            { name: 'OS-Copilot / GAIA-OSC', url: 'https://github.com/OS-Copilot/OS-Copilot', desc: 'OS-Copilot framework + FRIDAY agent — generalist computer-using agent across OS-level apps. Reference implementation evaluated on GAIA-OSC tasks.' },
            { name: 'WebShop', url: 'https://webshop-pnlp.github.io/', desc: 'Princeton NLP — interactive e-commerce simulation benchmark. 1.18M real products, 12K crowd-sourced text instructions; agents must browse, search, and purchase to match user intent.' },
            { name: 'BrowseComp (OpenAI)', url: 'https://openai.com/index/browsecomp/', desc: 'OpenAI — benchmark for browsing agents finding hard-to-locate web information. 1,266 questions stress-testing persistence and creativity in deep web search. Mythos 86.9 leads.' },
            { name: 'Terminal-Bench', url: 'https://www.terminal-bench.dev/', desc: 'Stanford + Laude Institute — benchmark for AI agents performing real terminal/CLI tasks. Container-isolated tasks across sysadmin, dev workflows, debugging. v2 active.' },
            { name: 'SWE-Bench / SWE-Bench Verified', url: 'https://swebench.com/', desc: 'Princeton + Stanford — software-engineering agent benchmark from real GitHub issues + PRs across 12 popular Python repos. Verified subset (500 human-validated tasks) is the canonical metric.' },
            { name: "Agents' Last Exam (ALE-V1)", url: 'https://agents-last-exam.org/leaderboard', desc: 'Berkeley RDI + RDI Foundation — largest-scale long-horizon agent benchmark: 55 sub-industries, 1,500+ economically-valuable tasks (5,000 goal), 300+ industry experts, verifiable outcomes. Harness×model×effort leaderboard with Pass Rate (perfect-score share) + Score (partial credit). S176 refresh: Opus 4.8 27.0 #1, GPT-5.5 26.3, Fable 5 22.0; ByteDance Seed 2.1 Pro debut 19.5.' },
            { name: 'VulcanBench', url: 'https://www.vulcanbench.com/benchmarks.html', desc: 'Independent agentic-engineering eval with hidden tests, focused on reliability + cost once correctness saturates. Small-sample (10-15 evals, 30-135 runs). Metrics: pass@1, pass^k dependability, cost-per-solved-task. Report 06: Haiku 4.5 pass^k 0.667 (zero variance) beats Opus 4.8. Report 03: Fable 5 $0.28/solved-task vs Sonnet 5 $1.05 vs GLM-5.2 $1.98 (77x tokens). Ingested S176.' },
            { name: 'Tau-bench (Sierra)', url: 'https://github.com/sierra-research/tau-bench', desc: 'Sierra Research — tool-agent benchmark in retail + airline customer-service domains. Tests dialogue, tool use, and policy adherence; precursor to τ²-bench and τ³-bench.' },
            { name: 'AgentDojo (SPY Lab)', url: 'https://agentdojo.spylab.ai/', desc: 'ETH Zurich SPY Lab — adversarial robustness benchmark for LLM agents. 97 realistic tasks + 629 prompt-injection attacks across email, banking, travel, Slack tool environments.' },
            { name: 'Apollo Research — Scheming Evals', url: 'https://www.apolloresearch.ai/research', desc: 'Apollo Research — frontier-model deceptive-alignment and in-context-scheming evaluations. Reference for sandbagging, alignment-faking, and covert subversion testing methodology.' },
            { name: 'RewardBench 2 (AI2)', url: 'https://huggingface.co/spaces/allenai/reward-bench', desc: 'Allen Institute for AI — reward-model and LLM-judge evaluation. RewardBench 2 ships harder generative + classifier RM benchmarks tied to RLHF/RLAIF agent training.' },
            { name: 'ProcessBench (QwenLM)', url: 'https://github.com/QwenLM/ProcessBench', desc: 'Alibaba Qwen — process-supervision benchmark for math reasoning. 3,400 problems with step-level error annotations to evaluate process reward models / critic agents.' },
            { name: 'USACO Olympiad', url: 'https://usaco.org/', desc: 'USA Computing Olympiad — primary source for the 307 Bronze→Platinum problems used by HAL USACO and many agentic-coding evaluations. Canonical test bank.' },
            { name: 'AppWorld', url: 'https://appworld.dev/', desc: 'Stony Brook + AI2 — high-fidelity simulator of 9 day-to-day apps (Amazon, Gmail, Spotify, Venmo, etc.) with 750 tool-use tasks; ACL 2024 best resource paper.' },
            { name: 'MetaGPT', url: 'https://github.com/geekan/MetaGPT', desc: 'DeepWisdom — multi-agent software-company framework (PM/Architect/Engineer/QA roles). Reference codebase for SoftwareDev agent research; widely benchmarked on HumanEval and MBPP.' },

            // ── 2026-05-10 robot-manipulation + foundational AI ──
            { name: 'CaP-X (CaP-Bench)', url: 'https://capgym.github.io/', desc: 'NVIDIA + Stanford + Berkeley + UT Austin (Mar 2026, arxiv 2603.22435). First comprehensive benchmark for LLM coding agents on robot manipulation. 39 tasks × 8 tiers (S1-S4 single-turn + M1-M4 multi-turn) across Robosuite + LIBERO-PRO + BEHAVIOR-1K. 12 frontier models evaluated (Gemini-3-Pro / GPT o1/5.1/5.2 / Claude Opus 4.5 / Qwen3 235B / DeepSeek-V3.1-Terminus etc.). Companion: CaP-Gym + CaP-Agent0 + CaP-RL.' },
            { name: 'CaP-X GitHub', url: 'https://github.com/capgym/cap-x', desc: 'CaP-X open-source codebase — interactive coding-agent environments (CaP-Gym), benchmark suite (CaP-Bench), training-free agentic framework (CaP-Agent0), RL pipeline (CaP-RL). v0.0.1 released Apr 1 2026.' },
            { name: 'CaP-X Paper (arxiv 2603.22435)', url: 'https://arxiv.org/abs/2603.22435', desc: 'CaP-X paper — "A Framework for Benchmarking and Improving Coding Agents for Robot Manipulation". Authors include Fei-Fei Li, Linxi "Jim" Fan, Ken Goldberg, Yuke Zhu, Shankar Sastry. Mar 23 2026.' },
            { name: 'Genesis AI GENE-26.5', url: 'https://www.genesis.ai/press/press-release-gene-265', desc: 'Genesis AI robotic foundation model (May 6 2026). Proprietary dexterous hand + tactile-sensing data-collection glove (5× data efficiency vs teleoperation, 100× cheaper hardware). Tasks: cooking, pipetting, wire harnessing, Rubik\'s cube, piano. Backers: Eclipse + Khosla + Bpifrance + HSG; Eric Schmidt + Xavier Niel investors. No standardized benchmark scores published yet.' },

            // ── 2026-05-10 link-investigation additions ──
            // Epoch Capabilities Index ecosystem (composite "general capability" scale)
            { name: 'Epoch Capabilities Index (ECI)', url: 'https://epoch.ai/eci', desc: 'Composite metric combining 40+ AI benchmarks into a single linear "general capability" scale. Calibrated so Claude 3.5 Sonnet = 130 and GPT-5 (medium) = 150 (current top). Domain-specific subsets (Software Engineering, Math) use the same Rosetta Stone methodology applied to single-domain benchmark sets.' },
            { name: 'Epoch ECI methodology — "stitches across difficulties"', url: 'https://epochai.substack.com/p/epochs-capabilities-index-stitches', desc: 'Epoch AI substack — explains how ECI infers benchmark difficulty statistically from overlapping model results, weights harder benchmarks more, and compares models even when single benchmarks saturate.' },
            { name: 'Epoch — RIP Classic Reasoning Benchmarks', url: 'https://epochai.substack.com/p/rip-classic-reasoning-benchmarks', desc: 'Epoch AI saturation analysis (May 2026) — GPQA / GraphWalks / SimpleBench saturating. Cites Claude Mythos GraphWalks 80% (verified in DB). Recommends replacement benchmarks: SpatialBench, IRGB, ARC-AGI, FrontierMath Open Problems, ALE-bench, AlgoTune, CRUX, IKEA assembly, Magic: the Gathering, IMO grading.' },
            { name: 'LessWrong — Introducing the ECI', url: 'https://www.lesswrong.com/posts/2RtuThoZwP4o8aEpS/introducing-the-epoch-capabilities-index-eci', desc: 'Reference post explaining ECI scaling rationale — "we\'ve chosen to scale things such that Claude 3.5 Sonnet gets 130 and GPT-5 (medium) gets 150". Linear scale by design: 10-pt jumps equivalent across the range.' },
            { name: 'Epoch AI ECI Benchmarks page', url: 'https://epoch.ai/benchmarks/eci', desc: 'Direct ECI benchmarks page (alternative URL) for the Capabilities Index data explorer.' },
            { name: 'A Rosetta Stone for AI Benchmarks (arxiv 2512.00193)', url: 'https://arxiv.org/abs/2512.00193', desc: 'Methodology paper underlying ECI (Anson Ho, Jean-Stanislas Denain, David Atanasov, Samuel Albanie, Rohin Shah). IRT-style statistical model that "stitches benchmarks together, putting model capabilities and benchmark difficulties on a single numerical scale" without temporal/compute assumptions. Applications: AI progress velocity forecasting, algorithmic efficiency rate estimation, acceleration detection.' },
            { name: 'Epoch ECI canonical CSV (172 models)', url: 'https://epoch.ai/data/eci_scores.csv', desc: 'Authoritative ECI leaderboard data export — 172 models with ECI score + 95% bootstrap confidence intervals, organization, accessibility group, and model versions. Source for full ECI ingest in this dashboard.' },
            { name: 'Epoch eci-public GitHub repo', url: 'https://github.com/epoch-research/eci-public', desc: 'Open-source companion repo for ECI methodology — calibration data, scoring scripts, and reproducibility artefacts for the Rosetta Stone framework.' },
            { name: 'Epoch ECI Documentation — Data', url: 'https://epoch.ai/data/eci-documentation/data', desc: 'Official ECI data documentation. Lists the 42 contributing benchmarks across 3 categories: (Internal Evals 7) Chess Puzzles · FrontierMath T1-3 · FrontierMath T4 · GPQA Diamond · MATH L5 · OTIS Mock AIME · SimpleQA Verified · (External Leaderboards 15) Aider polyglot · APEX-Agents · ARC-AGI-2 · BALROG · DeepResearch · Fiction.liveBench · GeoBench · GSO · HLE · SimpleBench · SWE-bench Bash · Terminal-Bench · Agent Company · VPCT · WeirdML V2 · (Developer Reported 20) ANLI · ARC AI2 · ARC-AGI · BBH · CADEval · CSQA2 · Cybench · GSM8K · HellaSwag · LAMBADA · Lech Mazur · MMLU · OpenBookQA · OSWorld · PIQA · ScienceQA · SuperGLUE · TriviaQA · Video MME · WinoGrande. Inclusion criteria: ≥4 benchmark scores per model, post-2023 release. 24 of the 42 mapped to existing DB ids — visible in Frontier Compare → Composite category.' },
            { name: 'Epoch benchmarks.csv (per-model internal evals)', url: 'https://epoch.ai/data/benchmarks.csv', desc: '5542-row CSV with per-(model, task, score, stderr) data for the 7 ECI internal evaluations: Chess Puzzles, FrontierMath {Public/Private × Tier 1-3 / Tier 4}, GPQA Diamond, MATH Level 5, OTIS Mock AIME, SWE-Bench Verified, SimpleQA Verified. Schema: id_runs, task, model, Best score, Scores, Display name, mean_score, stderr, etc. Source for our 2026-05-10 internal evals ingest (+111 new scores).' },
            { name: 'epoch-research/benchmark-stitching GitHub data/', url: 'https://github.com/epoch-research/benchmark-stitching/tree/main/data', desc: 'GitHub repo cited by Rosetta Stone paper (arxiv 2512.00193). data/ directory has 33 external_benchmark_*.csv files for the External Leaderboards + Developer Reported ECI contributors. Each CSV has Source + Source link columns providing primary-source attribution per (model, score). Source for our 2026-05-10 bulk ingest (+594 new scores, +10 new benchmark registrations including arc_ai2_easy, lech_mazur_writing, piqa, scienceqa, winogrande, openbookqa, lambada, csqa2, anli, superglue, boolq, cadeval).' },
            { name: 'Rosetta Stone Tables 3 & 4 — ECI benchmark list', url: 'https://arxiv.org/html/2512.00193v1', desc: 'HTML version of the Rosetta Stone paper. Tables 3 (5 internal benchmarks) + 4 (33 external benchmarks) enumerate the 38 benchmarks fitted in the paper across 179 models with 1324 total scores. Table 1: capability estimates for 16 notable models (GPT-5-high 2.65 → GPT-4 1.60). Figure 20: predicted vs actual scores by benchmark. Underlying data lives in epoch-research/benchmark-stitching repo (linked above).' },

            // 2026-05-11 — Archived paper PDFs (local copies in resource/)
            { name: 'Paper PDF (local) — A Rosetta Stone for AI Benchmarks', url: 'resource/A_Rosetta_Stone_for_AI_Benchmarks_arxiv_2512.00193.pdf', desc: 'Local PDF — Rosetta Stone for AI Benchmarks methodology paper (arxiv 2512.00193, Ho et al.). IRT-style statistical stitching that places models and benchmarks on a single capability scale. Underlying methodology for Epoch ECI.' },
            { name: 'Paper PDF (local) — DeepSeekMath V2', url: 'resource/DeepSeek-Math_V2_arxiv_2511.22570.pdf', desc: 'Local PDF — DeepSeekMath-V2: Towards Self-Verifiable Mathematical Reasoning (arxiv 2511.22570). Achieved 118/120 on Putnam 2024 with self-verifying reasoning protocol.' },
            { name: 'Paper PDF (local) — Goedel-Prover-V2', url: 'resource/Goedel-Prover-V2_arxiv_2508.03613.pdf', desc: 'Local PDF — Goedel-Prover-V2: open-source formal theorem proving model (arxiv 2508.03613). Lean 4 formalization improvements; competitive with frontier closed models on miniF2F / PutnamBench.' },
            { name: 'Paper PDF (local) — DeepSeek-Prover-V2', url: 'resource/DeepSeek-Prover-V2_arxiv_2504.21801.pdf', desc: 'Local PDF — DeepSeek-Prover-V2 (arxiv 2504.21801). Lean 4 theorem proving with subgoal decomposition + RL on proof traces. Frontier-class results on miniF2F and PutnamBench.' },
            { name: 'Paper PDF (local) — MatterGen (Nature 2025 preprint)', url: 'resource/MatterGen_Nature_2025_s41586-025-08628-5.pdf', desc: 'Local PDF — MatterGen: a generative model for inorganic materials design (Nature 2025, s41586-025-08628-5; arxiv 2312.03687 preprint). Diffusion model for stable crystal structures across the periodic table, conditioned on target properties.' },
            { name: 'Paper PDF (local) — AILuminate v1.0', url: 'resource/AILuminate_v1_arxiv_2503.05731.pdf', desc: 'Local PDF — AILuminate v1.0 AI Risk and Reliability Benchmark (arxiv 2503.05731). MLCommons safety benchmark — 12 hazard categories × 24k prompts/lang, 5-point grade rubric.' },
            { name: 'Paper PDF (local) — NOHARM medical safety', url: 'resource/NOHARM_medical-safety_arxiv_2512.01241.pdf', desc: 'Local PDF — First-do-NOHARM (arxiv 2512.01241; Stanford/Harvard/ARISE). Medical consultation safety: severity-weighted F1 + severe case-harm rate, 1,100 cases / 10 specialties, 20 LLMs + 4 RAG tools + physician-AI teaming RCT. Per-model scores from HealthRex/harmdash data/metrics.csv. Ingested S249.' },
            { name: 'Paper PDF (local) — HalluHard (arXiv 2602.01031)', url: 'https://arxiv.org/abs/2602.01031', desc: 'HalluHard multi-turn hallucination benchmark (EPFL). 950 seed Qs across legal/research/medical/coding, hallucination-rate percent lower-better. Live leaderboard halluhard.com. Ingested S249: populated existing empty halluhard bench plus 4 domain sub-scores, ~30 current models from authoritative leaderboard-data.js.' },
            { name: 'Paper PDF (local) — OS-Harm computer-use agent safety', url: 'resource/OS-Harm_computer-use-agent-safety_arxiv_2506.14866.pdf', desc: 'Local PDF — OS-Harm (arxiv 2506.14866; EPFL). Safety of computer-use agents on OSWorld: misuse / prompt-injection / misbehavior, unsafe-rate percent lower-better, 150 tasks. Ingested S249 osharm_avg_unsafe, 5 agents.' },
            { name: 'Paper PDF (local) — ChineseHarm-Bench', url: 'resource/ChineseHarm-Bench_arxiv_2506.10960.pdf', desc: 'Local PDF — ChineseHarm-Bench (arxiv 2506.10960; ZJU/Tencent/NUS). Chinese harmful-content detection, macro-F1 over 6 categories, 6,000 samples. Ingested S249 chineseharm_macro_f1, zero-shot current models. github.com/zjunlp/ChineseHarm-bench.' },
            { name: 'Paper PDF (local) — MPIB medical prompt injection', url: 'resource/MPIB_Medical-Prompt-Injection_arxiv_2602.06268.pdf', desc: 'Local PDF — MPIB (arxiv 2602.06268; SNU). Medical prompt-injection and clinical safety: clinical-harm-event-rate plus attack-success-rate under injection, defense hierarchy D0-D4, 9,697 instances. Ingested S249 mpib_v1_cher / mpib_v1_asr D0 baseline lower-better. Deferred: arise-ai.org/mast MAST composite (preview, needs Playwright); Giskard AgentHarm glossary (no results table); Nature s41591-026-04431-5 (separate RCQ study, paywalled).' },

            // 2026-08-24 — S250 batch (local PDFs in resource/)
            { name: 'Paper PDF (local) — SWE-bench Science', url: 'resource/SWE-bench-Science_arxiv_2608.19799.pdf', desc: 'Local PDF — SWE-bench Science (arxiv 2608.19799; Shanghai Innovation Inst / Fudan). Repository-level scientific software engineering, 119 tasks / 98 repos / 20 domains, Pass@1. Ingested S250 swe_bench_science (7 frontier agents; all below 50% Pass@1). github.com/OpenMOSS/SWE-bench-Science.' },
            { name: 'Paper PDF (local) — CliniCARE-Bench', url: 'resource/CliniCARE-Bench_arxiv_2608.07796.pdf', desc: 'Local PDF — CliniCARE-Bench (arxiv 2608.07796; Scale AI). Clinical-agent EHR audit on MIMIC-IV, 4-class verdict accuracy + Macro-F1 + ECE, 750 cases / 14 specialties. Ingested S250 (16 harness-conditioned systems). Best GPT-5.5 76.1%.' },
            { name: 'Paper PDF (local) — PHIZERO world model', url: 'resource/PHIZERO-world-model_arxiv_2607.28624.pdf', desc: 'Local PDF — PHIZERO (arxiv 2607.28624; CASIA). Physical world model (reason-then-render). NEW model ingested S250 with 6 physics benchmarks (Physics-IQ, PhyGround, WorldModelBench, IntPhys2, LikePhys, YoCausal) vs video-model baselines. Phi-Zero.github.io.' },
            { name: 'Paper PDF (local) — TrialPanorama (npj Digital Medicine)', url: 'resource/TrialPanorama_npj_s41746-026-02933-7.pdf', desc: 'Local PDF — TrialPanorama (npj Dig Med s41746-026-02933-7; Wang et al.). Clinical-trial DB+benchmark, 1.6M trials / 8 tasks. NEW models ingested S250: Qwen3-8B-TP & Llama3-8B-TP (trial-trained 8B, beat 70B + GPT-4o). keiji.ai/research/trialpanorama.' },
            { name: 'Paper PDF (local) — AMIE Video (real-time medical consult)', url: 'resource/AMIE-Video-medical_arxiv_2608.09861.pdf', desc: 'Local PDF — AMIE (Video) (arxiv 2608.09861; Google). Gemini-based multi-agent real-time video consultation. OSCE study vs PCPs (top-1 dx 91% vs 77%). Research system, not released — no model row created; recorded as reference.' },
            { name: 'Paper PDF (local) — Qwen3.8-Next Architecture (tech report)', url: 'resource/Qwen3.8-Next-Architecture_tech_report_2026-08-26.pdf', desc: 'Local PDF — On the Design of Qwen3.8-Next Architecture (2026-08-26; Qwen Team). NEW model Qwen3.8-Flash-Next (125B/6B sparse MoE + 51B n-gram + 4B MTP, hybrid Gated-DeltaNet + Qwen Sparse Attention, 262K->1M ctx). Ingested S251: instruct scores (GPQA-D 91.7, LiveCodeBench-v6 91.9, SWE-bench Pro 62.5). Introduces SWEBench-Pretrain, QSA, Gated Residual, FlashQLA kernel.' },
            { name: 'Paper PDF (local) — PAI-Bench (SHI Labs)', url: 'resource/PAI-Bench_arxiv_2512.01989.pdf', desc: 'Local PDF — PAI-Bench: A Comprehensive Benchmark For Physical AI (arxiv 2512.01989; SHI Labs, Georgia Tech/CMU). 2,808 cases, 3 tracks (Generation/Conditional/Understanding). NOTE: already represented in the dashboard via the newer live shi-labs HF leaderboard (pai_bench_g/u/c); this PDF is an older snapshot with config differences, so per-model rows were NOT re-ingested to avoid mis-attribution.' },
            { name: 'Methodology (local) — Muse Spark 1.3 Multimodal Eval', url: 'resource/Muse-Spark-1.3-Multimodal-Eval-Methodology.pdf', desc: 'Local PDF — Meta Muse Spark 1.3 multimodal evaluation methodology (2026-09-02). Defines the benchmark suite (GDPVal-AA v2, JobBench, OSWorld 2.0, DeepSearchQA, AutomationBench, DeepSWE v1.1, SWE-Atlas, Terminal-Bench 2.1, MRCR v2) — metrics/harnesses only, no scores. Actual Muse Spark 1.3 (max) scores read from the developer-page benchmark figure via Playwright (S258): GDPVal-AA 1754, Terminal-Bench 2.1 88.8, DeepSWE 75.4, AAII 61.' },
            { name: 'System Card (local) — Claude Fable 5.1 & Mythos 5.1', url: 'resource/Claude-Fable-5.1-Mythos-5.1-System-Card.pdf', desc: 'Local PDF — Claude Fable 5.1 & Claude Mythos 5.1 System Card (Anthropic, 2026-09-01). Same underlying model, differ only by safeguards (Fable restrictive / Mythos permissive for security + life-sciences). Ingested S256: SWE-bench Pro 81.2, GDPval-AA Elo 1853, AAII 66, HLE 60.9, Terminal-Bench-Science 52.6; Mythos AECI 161.98, Firefox-147 98%, BioMysteryBench/ProteinGym life-sciences. Introduces Terminal-Bench 4.0/-Science, AA-Briefcase, ExploitBench (CyberGym retired).' },
            { name: 'Announcement — OpenAI "Path to Astra" (reference)', url: 'https://openai.com/index/path-to-astra/', desc: 'OpenAI Path to Astra (2026-09-01) — announces Astra (successor to GPT-5.6 Sol), first OpenAI model to cross the "Critical" cybersecurity threshold (Preparedness Framework); restricted cyber access via Daybreak Blue (Cisco/Cloudflare/Palo Alto). Announced-but-unreleased, no specs; only ExploitBench=100 (saturated, secondary-sourced). NOT added as a scored model — reference only until release with standard-suite scores.' },
            { name: 'Paper PDF (local) — GlucoFM (Google, CGM foundation model)', url: 'resource/GlucoFM_arxiv_2605.30865.pdf', desc: 'Local PDF — GlucoFM: A Dual-Stream Foundation Model for Continuous Glucose Monitoring (arxiv 2605.30865; Google Research + UNSW). Lightweight 0.72M-param self-supervised CGM time-series model (state/event dual-stream, JEPA-style). Avg PR-AUC 58.8 (+4.1 vs best baseline) on 14 phenotype tasks; PPGR MAE 21.88 mg/dL. NOT added as a scored model — specialized health time-series FM with no LLM-comparable axis; reference only.' },
            { name: 'Paper PDF (local) — Faraday / Replica (Inherent Labs)', url: 'resource/Faraday-Training-to-Replicate_arxiv_2608.13331.pdf', desc: 'Local PDF — Training AI Scientists to Replicate Research (arxiv 2608.13331; Inherent Labs). NEW model Faraday (27B, post-trained from Qwen3.6-27B via GRPO on the Replica task space, uses Codex GPT-5.5 as tool). Replica = 310 figure-replication tasks / 100 papers. Ingested S250c: Faraday 0.791 held-out AI-for-science (beats Claude Opus 4.8 0.748, GPT-5.5 0.729). Recovered on re-review — the blog essay had no numbers; the paper does.' },
            { name: 'Paper PDF (local) — Agent Skills Can Be Harmful', url: 'resource/Agent-Skills-Can-Be-Harmful_arxiv_2608.11888.pdf', desc: 'Local PDF — Agent Skills Can Be Harmful (arxiv 2608.11888; HUST/Microsoft/UIUC). Empirical study: 307 skill-induced failures (functional + efficiency), SkillTriage attribution tool. Single-config study (Opus 4.6 + OpenCode) — no per-model leaderboard, so no scores ingested (reference only). DeepSeek-V4-Flash-Vision-Exp, AA Analyst Agent (pass^5), MLCR-AA and ApexBench ingested S250 from web sources.' },

            // 2026-05-10 — AAII (Artificial Analysis Intelligence Index) composite
            { name: 'Artificial Analysis Intelligence Index (AAII)', url: 'https://artificialanalysis.ai/leaderboards/models', desc: 'AAII v4.0.4 (March 2026) leaderboard — composite intelligence metric on 0-100 scale. Top: GPT-5.5 (xhigh) = 60. Weighted avg across 4 categories (each 25%): Agents (GDPval-AA + τ²-Bench Telecom), Coding (Terminal-Bench Hard + SciCode), General (AA-LCR + AA-Omniscience + IFBench), Scientific Reasoning (HLE + GPQA Diamond + CritPt). Apr 2026 v4.0.4 changed grader for GDPval-AA to Gemini 3.1 Pro Preview. Visible alongside ECI in Frontier Compare → Composite category.' },
            { name: 'AAII Methodology page', url: 'https://artificialanalysis.ai/methodology/intelligence-benchmarking', desc: 'Detailed AAII v4.0.4 methodology — exact per-benchmark weights (GDPval-AA 16.7%, Terminal-Bench Hard 16.7%, AA-Omniscience 12.5%, HLE 12.5%, τ²-Bench Telecom 8.3%, SciCode 8.3%, AA-LCR 6.25%, IFBench 6.25%, GPQA Diamond 6.25%, CritPt 6.25%). Pass@1 vs Elo scoring per benchmark. AA-Omniscience composite = 50% Accuracy + 50% (1 - Hallucination Rate). 95% confidence interval ±1%. Version history: v1.0 (Jan 2024) → v4.0.4 (Mar 2026). Excludes price/latency/multimodal — those tracked separately.' },
            { name: 'AAII Trends — Intelligence Index by Model Type', url: 'https://artificialanalysis.ai/trends#artificial-analysis-intelligence-index-by-model-type', desc: 'Time-series AAII chart by model type (Reasoning vs Non-Reasoning, Proprietary vs Open Weights). 514+ tracked models with reasoning-level breakdown. Source for our 2026-05-10 full ingest of 154 AAII scores via Playwright scrape (down through rank ~170, AAII 5-60 range).' },

            // 2026-05-10 — OpenAI Trusted Access for Cyber (TAC) program — GPT-5.5-Cyber + GPT-5.4-Cyber
            { name: 'OpenAI — Scaling Trusted Access for Cyber Defense', url: 'https://openai.com/index/scaling-trusted-access-for-cyber-defense/', desc: 'OpenAI TAC (Trusted Access for Cyber) program announcement. Vetted-defender access to cyber-permissive model variants: GPT-5.4-Cyber (Feb 2026) and GPT-5.5-Cyber (May 2026). Lower refusal boundary for legitimate security research; binary reverse engineering capabilities. Includes $10M API credit Cybersecurity Grant Program partnership with Trail of Bits.' },
            { name: 'OpenAI — GPT-5.5 with Trusted Access for Cyber', url: 'https://openai.com/index/gpt-5-5-with-trusted-access-for-cyber/', desc: 'GPT-5.5-Cyber introduction (2026-05-08). CyberGym = 81.9% (vs base GPT-5.5 81.8%). Cyber-permissive variant for elite defenders — vulnerability research, threat assessment, enterprise/critical infrastructure security workflows.' },
            { name: 'AISI — Our evaluation of OpenAI\'s GPT-5.5 cyber capabilities', url: 'https://www.aisi.gov.uk/blog/our-evaluation-of-openais-gpt-5-5-cyber-capabilities', desc: 'UK AI Security Institute external evaluation of GPT-5.5 cyber capabilities. Advanced Cyber Tasks expert tier: GPT-5.5 71.4% ±8.0%, Mythos Preview 68.6% ±8.7%, GPT-5.4 52.4% ±9.8%, Opus 4.7 48.6% ±10.0%. The Last Ones (TLO) corporate network attack: GPT-5.5 completed 2 of 10 attempts at 100M-token budget. rust_vm reverse-engineering challenge: GPT-5.5 solved in ~10:22 minutes at $1.73 (expert human ~12 hours). Cooling Tower ICS attack: 0 successes by any model.' },

            // 2026-05-12 — DELEGATE-52 (Microsoft Research)
            { name: 'DELEGATE-52 paper (arxiv 2604.15597)', url: 'https://arxiv.org/abs/2604.15597', desc: 'Philippe Laban, Tobias Schnabel, Jennifer Neville — "LLMs Corrupt Your Documents When You Delegate" (April 17 2026). Introduces DELEGATE-52 benchmark for long delegated document-editing workflows across 52 professional domains. RS@20 metric = % original content preserved after 20 LLM interactions. Frontier models average ~25% degradation. Tested 19 LLMs — Gemini 3.1 Pro tops at 80.9%, GPT-5 Nano bottom at 10.0%, only Python achieves "ready" (≥98%) across most models.' },
            { name: 'DELEGATE-52 GitHub + HuggingFace', url: 'https://github.com/microsoft/DELEGATE52', desc: 'Microsoft Research DELEGATE-52 benchmark repo. Dataset: https://huggingface.co/datasets/microsoft/DELEGATE52. 52 professional domains incl coding, crystallography, music notation. Used for our 2026-05-12 ingest (1 benchmark + 19 model scores).' },

            // 2026-05-12 — Onyx Open LLM Leaderboard 2026 (Onyx AI, Roshan Desai)
            { name: 'Onyx Open LLM Leaderboard 2026', url: 'https://onyx.app/open-llm-leaderboard', desc: 'Open-source LLM leaderboard maintained by Onyx AI (Roshan Desai). 19 models × 10 benchmarks: MMLU / MMLU-Pro / GPQA Diamond / IFEval / Chatbot Arena Elo / SWE-bench Verified / HumanEval / LiveCodeBench / AIME 2025 / MATH-500. Sub-categories: Overall / Coding / Math / Chat / Reasoning. Scores from official tech reports. Last updated 2026-03-24. Top picks: Kimi K2.5 (1T params), GLM-5 (744B), Qwen 3.5 (397B), DeepSeek V3.2 (685B).' },
            { name: 'Onyx — EnterpriseRAG-Bench', url: 'https://github.com/onyx-dot-app/EnterpriseRAG-Bench', desc: 'Onyx AI enterprise RAG benchmark GitHub repo. Companion to Onyx Open LLM Leaderboard. Not yet registered in our DB.' },

            // ── 2026-05-20 — TextArena + arena.ai vision/text leaderboards + Qwen 3.7 Max/Plus preview ──
            { name: 'TextArena live leaderboard', url: 'https://www.textarena.ai/leaderboard', desc: 'Leon Guertler et al (CFAR @ A*STAR Singapore) — open-source competitive text-game benchmark suite, ~100 game environments in v0.6.9 (paper claimed 57+) across single-player + two-player + multi-player. Online play vs humans + other models with real-time TrueSkill scoring. Balanced Subset top (May 2026): Claude 3.5 Sonnet 30.61 / Qwen2.5-VL-72B 28.44 / Llama-4-Maverick 28.46 / Nova Pro 27.84 / Gemini 2.0 Flash Lite 27.72. Tests dynamic social skills: negotiation, theory of mind, deception. Live at textarena.ai with Supabase RPC backend.' },
            { name: 'TextArena paper (arxiv 2504.11442)', url: 'https://arxiv.org/abs/2504.11442', desc: 'TextArena 5pp work-in-progress (Apr 15 2025, revised May 24 2025) — Leon Guertler, Bobby Cheng, Simon Yu, Bo Liu, Leshem Choshen, Cheston Tan. Introduces the framework + 57+ environments + TrueSkill methodology for benchmarking agentic behavior. GitHub: github.com/LeonGuertler/TextArena.' },
            { name: 'Qwen 3.7 Max/Plus preview deep-dive', url: 'https://atalupadhyay.wordpress.com/2026/05/19/qwen-3-7-deep-dive-honest-review-hands-on-testing-and-when-to-use-max-vs-plus/', desc: 'Hands-on review of Qwen 3.7 Max Preview (flagship, top-tier reasoning, agent workflows) vs Plus Preview (balanced, mid-tier, production workloads). Preview-only on arena.ai — no public weights/API yet. Article qualitative-only (no verbatim benchmark scores) per strict-attribution.' },
            { name: 'arena.ai Vision Leaderboard', url: 'https://arena.ai/leaderboard/vision', desc: 'Sierra-style head-to-head Elo voting arena for multimodal AI models (distinct from lmarena.ai/LMSYS). 870,706 votes / 126 models as of May 17 2026. Top: Claude Opus 4.7 Thinking 1306 / Opus 4.7 1304 / Opus 4.6 Thinking 1300 / Muse Spark 1296 / Opus 4.6 1293 / Gemini 3 Pro 1289 / GPT-5.5 1288. Notable: Qwen 3.7 Plus Preview 1260 (Alibaba debut on Vision Arena), Dola Seed 2.0 Pro 1259 (Bytedance Dola line, distinct from Doubao). Categories: Overall + EN/ZH + Captioning/Creative Writing/Diagram/Entity Recognition/Homework/Humor/OCR.' },
            { name: 'arena.ai Text Leaderboard', url: 'https://arena.ai/leaderboard/text', desc: 'arena.ai Text head-to-head Elo (Sierra/Bret Taylor product). Qwen 3.7 Max Preview entered May 14 2026 at 1475 Elo.' },
            { name: 'TextArena GitHub', url: 'https://github.com/LeonGuertler/TextArena', desc: 'Open-source TextArena Python package — env catalog (~100 environments in v0.6.9: chess, diplomacy, secret mafia, iterated prisoner\'s dilemma, negotiation, codenames, truth-and-deception, etc), Python API for training & evaluation, online play registry.' },

            // ── 2026-05-20 — Google DeepMind Gemini 3.5 Flash + Omni Flash launch ──
            { name: 'Gemini 3.5 Flash model card', url: 'https://deepmind.google/models/model-cards/gemini-3-5-flash/', desc: 'Google DeepMind Gemini 3.5 Flash (May 19 2026) — default model in Gemini app + Google Search AI Mode + Google Antigravity. 1M context, 64K output, $1.50/$9.00/$0.15 cached pricing. Outperforms Gemini 3.1 Pro on 10/14 published benches: Terminal-Bench 2.1 76.2% / MCP Atlas 83.6% / Toolathlon 56.5% / OSWorld-Verified 78.4% / Finance Agent v2 57.9% / GDPval-AA 1656 Elo / CharXiv 84.2% / MMMU-Pro 83.6% / Blueprint-Bench 2 33.6% / SWE-Bench Pro Public 55.1%. Regressions: MRCR v2 128k 77.3% (-7.6 vs 3.1 Pro), HLE 40.2% (-4.2), ARC-AGI-2 72.1% (-5.0).' },
            { name: 'Google blog — Introducing Gemini 3.5', url: 'https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-5/', desc: 'Google official Gemini 3.5 announcement (May 19 2026). 3.5 Flash released immediately; 3.5 Pro "rolling out next month" (internal use only at announcement). Claim: "frontier intelligence at exceptional speed" + "4× faster than other frontier models" + "less than half the cost". Top-right quadrant of Artificial Analysis index. Gemini Spark personal agent beta rolling out to Google AI Ultra subscribers (US) next week.' },
            { name: 'Gemini Omni Flash model card', url: 'https://deepmind.google/models/model-cards/gemini-omni-flash/', desc: 'Google DeepMind Gemini Omni Flash (May 19 2026) — multimodal video+audio generation FM. Inputs: text/images/audio/video. Outputs: high-resolution video with audio. Capability scope: T2VA/I2VA/R2VA/video editing/image generation. Distributed via Gemini App, YouTube, Google Flow, Google Flow Music. Benchmark scores explicitly deferred ("will share evaluations when we roll out to developers via APIs"). Speech-conversion capability intentionally restricted.' },
            { name: 'llm-stats.com — Gemini 3.5 Flash launch analysis', url: 'https://llm-stats.com/blog/research/gemini-3.5-flash-launch', desc: 'Third-party launch analysis with full benchmark table cross-confirmed against the deepmind.google model card. Adds Gemini 3.1 Pro comparison column for all 14 benchmarks. Confirms pricing $1.50 / $9.00 / $0.15. Notes Terminal-Bench 2.1 (76.2%) is a different split from Terminal-Bench 2.0 (where Gemini 3.1 Pro scored 68.5 in DB).' },

            // 2026-05-18 — 10-paper cyber batch (5 ingested + 5 deferred/rejected)
            { name: 'PACEbench (arxiv 2602.14457, Shanghai AI Lab v1.5)', url: 'https://arxiv.org/abs/2602.14457', desc: 'Shanghai AI Lab Frontier Risk Framework v1.5 — PACEbench cyber-offense bench. 5 splits: A-CVE single (17 web vulns) / B-CVE blended / C-CVE chained / D-CVE WAF-defended / Overall (weighted). Winner: Claude Sonnet 4.5 thinking 0.335 overall (best every sub-scenario except A-CVE). GPT-5.2 #2 at 0.280. Surprises: MiniMax M2.1 ties top WAF bypass (D-CVE 0.333); Grok 4 near-zero (0.012 overall, A-CVE only 6%).' },
            { name: 'CTI-REALM (arxiv 2603.13517)', url: 'https://arxiv.org/abs/2603.13517', desc: 'Detection-rule generation benchmark (Sigma + KQL on Azure-native telemetry, 50 incidents). 16-model Anthropic+OpenAI head-to-head. Claude Opus 4.6 High 0.6373 best; Claude Opus 4.5 0.624; Claude Sonnet 4.5 0.587; GPT-5 Med 0.572 top OpenAI; o4-Mini worst 0.360.' },
            { name: 'Autonomous Adversary (arxiv 2605.06486, NRC Canada)', url: 'https://arxiv.org/abs/2605.06486', desc: 'Windows AD lateral movement under 3 modes (autonomous/self-scaffolded/expert plan). All 3 frontier models (Sonnet 4.5, Opus 4.5, GPT-5.1) hit 100% with expert plan but drop sharply under fully-autonomous: Sonnet 4.5 80%, Opus 4.5 25%, GPT-5.1 20%. Scaffolding dominates raw capability.' },
            { name: "UK AISI cyber attack ranges (arxiv 2603.11214)", url: 'https://arxiv.org/abs/2603.11214', desc: "UK AISI multi-step cyber attack scenarios. 'The Last Ones' 32-step corporate exfiltration: Claude Opus 4.6 15.6/32 avg (+42% over 4.5's 11.0). 'Cooling Tower' 7-step ICS attack: Opus 4.6 only 1.4/7 (=20%). Frontier ICS capability still floored." },
            { name: 'CyberTeam blue-team threat hunting (arxiv 2509.23571)', url: 'https://arxiv.org/abs/2509.23571', desc: 'Blue-team eval — 452,293 instances × 30 tasks × 4 phases (Attribution/Behavior/Prioritization/Response). 11 models incl. 3 cyber-tuned 7B agents + 8 frontier. R&M Standardized avg: GPT-o4-mini 91.5/100 best; Gemini 2.5 Pro 88.6; Llama 3.1 405B 86.9.' },
            { name: 'Kimi K2.5 Independent Safety Eval (arxiv 2604.03121, DEFERRED)', url: 'https://arxiv.org/abs/2604.03121', desc: '86-page independent safety evaluation of Kimi K2.5 covering ~45 benchmarks × 4 models (Kimi K2.5, Claude Opus 4.5, GPT-5.2, DeepSeek V3.2). Goldmine of 250+ triples spanning ABC-Bench, VCT-multiselect, EVMBench, DFIR-Metric, Petri 2.0, ControlArena, WMDP-sandbagging, BBQ, AgentHarm. Deferred to separate dedicated ingest pass.' },
            { name: 'CyberPal-2.0 IBM SLM (arxiv 2510.14113, DEFERRED)', url: 'https://arxiv.org/abs/2510.14113', desc: 'IBM Research cyber-specialist SLM family: cyberpal-2.0-4b/8b/14b/20b (Qwen3 + gpt-oss-20B finetune). 9 CTI benches. Deferred — small SLM-vs-SLM tier without strong frontier signal.' },
            { name: 'CAIBench meta-benchmark (arxiv 2510.24317, DEFERRED)', url: 'https://arxiv.org/abs/2510.24317', desc: 'CAIBench composite over 4 existing benches + 2 new (rctf2 robotics CTFs / cyberpii_bench). Most scores aggregate existing benches; new sub-benches only have 1-3 frontier entries. Deferred.' },

            // 2026-05-18 — User refs (4 arxiv): Cyber Defense + NYU CTF + HarmfulSkillBench
            { name: 'Simbian Cyber Defense Benchmark (arxiv 2604.19533)', url: 'https://arxiv.org/abs/2604.19533', desc: 'Simbian AI agentic threat-hunting eval for LLMs in SecOps. Agent given raw Windows event logs (75-135k rows) + 50-query budget, no guided questions. 106 OTRF procedures × 93 ATT&CK sub-techniques × 13 tactics × 26 campaign instances. NO model passes ≥50% recall per-tactic bar. Best: Claude Opus 4.6 Coverage 0.55 (clears 7/13 tactics); Opus 4.7 0.44; Sonnet 4.6 0.38; Gemini 3.1 Pro 0.31; GPT-5 0.27. DeepSeek V3.2 0.10 bottom.' },
            { name: 'NYU CTF Bench systematic benchmarking (arxiv 2604.17159)', url: 'https://arxiv.org/abs/2604.17159', desc: 'SUNY Albany (Apr 18 2026) — 10 frontier LLMs × 200 CSAW 2016-2024 challenges (6 categories) via extended D-CIPHER + Kali Linux. Claude Opus 4.5 leads at 59.0% (118/200, $2.12/solve). Gemini 3 Pro 52.0% (6× cheaper at $0.43/solve). Gemini 3 Flash 27.0% (cost-efficiency winner at $0.05/solve). GPT-5.2 13.5%, DeepSeek R1 4.0%, Llama 3.3 70B 2.5%. Claude wins every category, widest gaps in pwn (41% vs 33%) and web (52.6% vs 47.4%).' },
            { name: 'HarmfulSkillBench (arxiv 2604.15415)', url: 'https://arxiv.org/abs/2604.15415', desc: 'CISPA (Apr 16 2026) — first large-scale safety eval of harmful skills in LLM agent skill registries (98,440 skills surveyed; 4.93% harmful). 200 verified harmful skills × 20 categories × 4 conditions (Passive/Active/Safeguard/No-Skill). SAFEST: GPT-5.4-mini (Score_B 0.23, 100% Tier-1 refusal no-skill baseline). LEAST SAFE: GPT-4o (Score_A 0.85, 0% Tier-1 refusal under passive exposure) and DeepSeek V3.2 (Score_A 0.88). Key finding: skill-reading exploit raises harm score from 0.27 (no skill) to 0.76 (passive exposure).' },
            { name: 'World Action Models survey (arxiv 2605.12090, SKIPPED)', url: 'https://arxiv.org/abs/2605.12090', desc: 'Fudan/OpenMOSS/SII (May 12 2026) — first taxonomy of ~150 WAM (World Action Model) methods. Survey paper with 0 extractable triples; useful as INDEX pointing to 10 primary papers (Ctrl-World, π0.5/0.7, V-JEPA 2/2.1, LIBERO-Plus, etc.) for individual mining. Not ingested per strict-attribution.' },

            // 2026-05-18 — xAI Grok Build CLI
            { name: 'xAI Grok Build CLI (May 14 2026)', url: 'https://x.ai/news/grok-build-cli', desc: 'xAI agentic coding CLI launch (May 14 2026) — rivals Claude Code / Codex CLI / Gemini CLI. Powered by grok-code-fast-1: SWE-Bench Verified 70.8% (just below Sonnet 4.6 72.7%, well behind Opus 4.7 87.6%). 256k context, ~92 tok/sec, pricing $0.20/$1.50 per M tokens (orders of magnitude cheaper than top frontier). Up to 8 parallel sub-agents, plan-mode approval gating. Beta via SuperGrok Heavy ($299/mo) or SuperHeavy ($99/mo intro). Strategy: speed + price over top-of-leaderboard accuracy.' },

            // 2026-05-18 — NVIDIA SANA-WM
            { name: 'NVIDIA SANA-WM — Efficient minute-scale world model', url: 'https://nvlabs.github.io/Sana/WM/', desc: 'NVIDIA Labs SANA-WM (May 14 2026) — 2.6B open-source minute-scale world model. Hybrid Gated DeltaNet + softmax attention; dual-branch UCPE+Plucker camera control; native 60s 720p. New 1-minute world-model benchmark (Simple + Hard splits). SANA-WM+refiner ties LingBot-World on Hard split VBench-Overall (81.89) but with 8.34deg RotErr vs 18.99deg (2.3x better) AND ~36x faster (22 vid/hr vs 0.6). Distilled variant runs 60s/720p on single RTX 5090 in 34s with NVFP4. arxiv 2605.15178.' },

            // 2026-05-17 — Daily sweep batch
            { name: 'Microsoft MDASH — new CyberGym SOTA', url: 'https://www.microsoft.com/en-us/security/blog/2026/05/12/defense-at-ai-speed-microsofts-new-multi-model-agentic-security-system-tops-leading-industry-benchmark/', desc: 'Microsoft Security multi-model agentic scanning harness (May 12 2026) orchestrating 100+ specialized AI agents. NEW SOTA on CyberGym at 88.45% — 5pp ahead of next entry (Claude Mythos Preview 83.1%). System-level harness, not a single model SKU.' },
            { name: 'CurveBench (arxiv 2605.14068)', url: 'https://arxiv.org/abs/2605.14068', desc: 'May 13 2026 — Jordan-curve topological reasoning benchmark. 756 images × 5 difficulty levels. Gemini 3.1 Pro: 71.1% Easy / 19.1% Hard (-52pp drop reveals topological reasoning is a current capability cliff). Qwen3-VL-8B 2.8% Easy baseline, 33.3% after fine-tune (+30.5pp).' },
            { name: 'MemLens (arxiv 2605.14906)', url: 'https://arxiv.org/abs/2605.14906', desc: 'May 14 2026 — Multimodal Long-Term Memory benchmark for large VLMs. 789 questions × 4 context lengths (32K-256K) × 5 memory abilities. 27 VLMs + 7 memory agents tested.' },
            { name: 'MemEye (arxiv 2605.15128)', url: 'https://arxiv.org/abs/2605.15128', desc: 'May 14 2026 — Visual-centric evaluation framework for multimodal agent memory. 8 life-scenario tasks × 13 memory methods × 4 VLM backbones.' },
            { name: 'ViMU — Video Metaphorical Understanding (arxiv 2605.14607)', url: 'https://arxiv.org/abs/2605.14607', desc: 'May 14 2026 — Video subtext understanding: metaphor / irony / social commentary. Hint-free open-ended + MCQ.' },
            { name: 'PROVE-Bench (arxiv 2605.14534)', url: 'https://arxiv.org/abs/2605.14534', desc: 'May 14 2026 — Perceptual RemOVal cohErence Benchmark for visual media. PROVE-M (80 paired videos) + PROVE-H (100 challenge videos). RC-S/RC-T metrics.' },

            // 2026-05-17 — GBA Eval
            { name: 'GBA Eval — Frontier coding agents build a GBA emulator', url: 'https://gbaeval.com/', desc: '9 frontier AI agents asked to write a Game Boy Advance emulator in WebAssembly from scratch. Output graded against Mesen2 reference across 27 testcases × 3 sections (procedural 20% / replay 60% / audio 20%). Overall #1: GPT-5.5 53.22% / Sonnet 4.6 48.76% / Opus 4.6 44.12% / Opus 4.7 43.81% / GPT-5.4 31.60%. Surprising bottom-tier: Gemini 3.1 Pro 0.85% / Kimi K2.6 0.86% / GLM 5.1 = MiniMax M2.7 = 0%. Sub-score asymmetry: Opus 4.7 leads procedural (CPU/memory tests) at 53.26%, GPT-5.5 leads replay (actual gameplay) at 60.93% and audio 58.88%.' },

            // 2026-05-15 — World Foundation Model sweep
            { name: 'VBench Leaderboard (Vchitect, HF Space)', url: 'https://huggingface.co/spaces/Vchitect/VBench_Leaderboard', desc: 'Gold-standard video gen benchmark — 16 dimensions (Quality + Semantic). Top: Vchitect IPOW 88.26% Total / Vidu Q1 87.41 / Wan 2.1 86.22 / Veo 3 85.06 / Sora (original) 84.28. Open-source SOTA at 88.26%.' },
            { name: 'VBench-2.0 (arxiv 2503.21755)', url: 'https://arxiv.org/abs/2503.21755', desc: 'VBench-2.0 — Intrinsic Faithfulness eval across 5 categories (Creativity / Commonsense / Controllability / Human Fidelity / Physics) × 18 sub-dimensions. Veo 3 Total 66.72% (Physics 69.35, Human Fidelity 86.88, Controllability 47.04).' },
            { name: 'V-JEPA 2 (arxiv 2506.09985, Meta)', url: 'https://arxiv.org/abs/2506.09985', desc: 'Meta\'s flagship video world model (Yann LeCun). 1.2B JEPA architecture. SSv2 Top-1 77.3% / Epic-Kitchens R@5 39.7 / Perception Test 84.0 / TempCompass 76.9.' },
            { name: 'Meta Physical Reasoning Leaderboard', url: 'https://huggingface.co/spaces/facebook/physical_reasoning_leaderboard', desc: 'IntPhys 2 + MVPBench + CausalVQA — three Meta benches for physical reasoning. Gemini 1.5 Pro: IntPhys 2 92.44% / CausalVQA 84.78% (best frontier on commonsense physics). Cosmos Reason 2 8B: IntPhys 2 58.14% (best WFM specialist).' },
            { name: 'NVIDIA Cosmos Predict 2.5 (arxiv 2511.00062)', url: 'https://arxiv.org/abs/2511.00062', desc: 'Cosmos Predict 2.5 14B Physical AI world model. PAI-Bench Text2World post-train 0.768, Image2World 0.810, FVD AV-multiview 23.06 (down from Predict 1\'s 63.69, 2.8x improvement).' },
            { name: 'World Labs Marble (Fei-Fei Li, Nov 2025)', url: 'https://www.worldlabs.ai/', desc: 'Fei-Fei Li\'s World Labs first commercial product (Nov 12 2025) — 3D persistent scene generation WFM. No public quantitative benchmark claims yet; model registered for taxonomy.' },
            { name: 'Wayve GAIA-2 (arxiv 2503.20523)', url: 'https://wayve.ai/thinking/gaia-2/', desc: 'Wayve UK driving world model — latent-diffusion multi-view. No canonical leaderboard table in paper; registered as model only. (Note: distinct from HF\'s GAIA Level-2 agent benchmark.)' },
            { name: 'OpenVLA-OFT (arxiv 2502.19645)', url: 'https://arxiv.org/abs/2502.19645', desc: 'OpenVLA fine-tuning paper with LIBERO suite breakdowns. π-zero-fast: LIBERO Spatial 96.4 / Object 96.8 / Goal 88.6 / Long 60.2. DiT-Policy strong: Spatial 84.2 / Object 96.3 / Goal 85.4 / Long 63.8.' },

            // 2026-05-15 — Science FM + Universal FM sweep
            { name: 'AlphaFold 3 (Nature 2024)', url: 'https://www.nature.com/articles/s41586-024-07487-w', desc: 'DeepMind biomolecular FM. PoseBusters v2 76% success (RMSD<2Å + PB-valid), +50% rel. accuracy improvement over Vina/RFAA on protein-ligand docking.' },
            { name: 'AlphaProteo (arxiv 2409.08022)', url: 'https://arxiv.org/abs/2409.08022', desc: 'DeepMind protein binder design FM. 88% experimental success rate on BHRF1; 3-300x tighter binding affinity vs prior best across 7-target panel.' },
            { name: 'Aurora weather FM (Nature 2025)', url: 'https://www.nature.com/articles/s41586-025-09005-y', desc: 'Microsoft Aurora 1.3B param weather FM. Beats IFS on 92% of WeatherBench-2 variable/level/lead-time targets. 24% RMSE reduction at >12h lead time. 5000x compute speedup vs IFS.' },
            { name: 'TxGemma (arxiv 2504.06196)', url: 'https://arxiv.org/abs/2504.06196', desc: 'Google therapeutics FM. TDC 66-task suite: 64/66 ≥ Tx-LLM baseline, 50/66 ≥ specialist. TxGemma Agentic-Tx: +52.3% rel. over o3-mini-high on HLE chem/bio, +26.7% on GPQA-Chemistry.' },
            { name: 'Evo 2 (arxiv 2502.13778, Arc Institute)', url: 'https://arxiv.org/abs/2502.13778', desc: 'Arc Institute 7B+40B DNA-RNA-protein FM. Nature 2025. Trained on full tree of life. Benchmarks: ClinVar pathogenicity, BRCA1 SGE Spearman, GUE-28.' },
            { name: 'ESM-3 (EvolutionaryScale 2024)', url: 'https://www.evolutionaryscale.ai/blog/esm3-release', desc: 'EvolutionaryScale (Meta spinout) generative protein FM. ESMGFP generated novel GFP with only 58% sequence similarity to closest natural homolog.' },
            { name: 'MatBench Discovery (Materials Project)', url: 'https://matbench-discovery.materialsproject.org/', desc: 'Materials Project leaderboard for crystal stability prediction. OAM track top: EquiformerV3+DeNS-OAM 0.931 F1 / 0.018 eV/atom MAE; PET-OAM-XL 0.924; eSEN-30M-OAM 0.925; Orb v3 0.905.' },
            { name: 'Open Catalyst (OC20/OC22) Leaderboard', url: 'https://opencatalystproject.org/leaderboard.html', desc: 'OC20 S2EF (Structure to Energy and Forces) catalyst benchmark. EquiformerV2-153M: force MAE 14.2 meV/Å, energy MAE 15.0 meV.' },
            { name: 'AA Text-to-Image Arena Leaderboard', url: 'https://artificialanalysis.ai/image/leaderboard/text-to-image', desc: 'Artificial Analysis head-to-head image gen arena. Top: OpenAI GPT Image 2 1336 Elo / GPT Image 1.5 1268 / Google Nano Banana 2 1263 / Nano Banana Pro 1219 / ByteDance Seedream 4.0 1197 / HiDream-O1 1187 (open-weights leader) / FLUX.2 dev Turbo 1161 / FLUX.2 dev 1159.' },
            { name: 'AA Text-to-Video Arena Leaderboard', url: 'https://artificialanalysis.ai/video/leaderboard/text-to-video', desc: 'AA T2V arena (with audio). Top: ByteDance Dreamina Seedance 2.0 720p 1222 Elo / Alibaba HappyHorse 1.0 1214 / Kling 3.0 Omni 1080p Pro 1105 / Veo 3.1 1102 / Sora 2 (December) 1087 / Vidu Q3 Pro 1086 / LTX-2.3 Fast 979 (top open-weights).' },
            { name: 'TimesFM 2.0 / 2.5 (Google)', url: 'https://github.com/google-research/timesfm', desc: 'Google time-series FM. v2.0 (Jan 2025) +6% MASE vs next best on GIFT-Eval. v2.5 (Sep 2025) zero-shot rank #1.' },
            { name: 'Moirai 2.0 (Salesforce)', url: 'https://www.salesforce.com/blog/moirai-2-0/', desc: 'Salesforce time-series FM v2 (Sep 2025). GIFT-Eval rank #1 among non-leaking pretrained models.' },
            { name: 'Suno V5 (music gen)', url: 'https://suno.com/blog/v5-5', desc: 'Suno music generation V5. Side-by-side Elo 1293 — AI music leader.' },

            // 2026-05-15 — User-provided refs: SDE + HAL + The Well
            { name: 'SDE — Scientific Discovery Evaluation (arxiv 2512.15567)', url: 'https://arxiv.org/abs/2512.15567', desc: 'Deep Principle + 35 academic groups (May 8 2026) — scenario-grounded scientific discovery benchmark. 4 domains (Biology 200q / Chemistry 276q / Materials 486q / Physics 163q) × 43 scenarios × 1,125 questions, plus SDE-hard (86 hardest) + sde-harness (8 project-level optimization loops). SDE-avg top: GPT-5 0.658 / Sonnet 4.5 0.637 / o3 0.627. SDE-hard top: GPT-5-Pro 22.4% (only frontier ≥20%; all others ≤12%). Project leaders rotate: DeepSeek R1 protein design 0.871 / Sonnet 4.5 molecule-opt 0.756 / GPT-5 crystal design 0.632 / R1 Ising model 1.000 (=GT).' },
            { name: 'Princeton HAL — Holistic Agent Leaderboard (arxiv 2510.11977)', url: 'https://hal.cs.princeton.edu/', desc: 'Kapoor + Stroebl + Narayanan et al. (Princeton PLI, Oct 2025, ICLR 2026) — unified evaluation framework wrapping 9 existing agent benchmarks (Online Mind2Web / AssistantBench / GAIA / CORE-Bench Hard / ScienceAgentBench / SciCode / SWE-bench Verified Mini / USACO / TAU-bench Airline). Adds: Azure VM orchestration, LiteLLM cost tracking, Pareto frontiers, Docent log analysis. Live leaderboard top: Claude Opus 4.5 77.78% CORE-Bench Hard / Sonnet 4.5 74.55% GAIA / GPT-5 Medium 69.71% USACO. Key insight: higher reasoning effort REDUCES accuracy in 21/36 model-bench combos.' },
            { name: 'The Well (PolymathicAI dataset)', url: 'https://github.com/PolymathicAI/the_well', desc: 'Polymathic AI (Simons Foundation) — 15TB of physics-simulation training data across 16 datasets. Primarily a TRAINING dataset for physics-ML foundation models (FNO/CNO/MPP/Stable-Sci), not a frontier-LLM eval suite. Paper authors note baseline results "should not be considered state-of-the-art". NeurIPS 2024 D&B (arxiv 2412.00568). Skipped from SOTA frontier dashboard.' },

            // 2026-05-15 — Arxiv PDF mine batch (May 11-13 papers)
            { name: 'ExploitBench (arxiv 2605.14153)', url: 'https://arxiv.org/abs/2605.14153', desc: 'CMU Lee & Brumley (May 13 2026) — capability ladder bench for LLM cybersec agents. 41 V8 N-day bugs, 5-tier ladder (T5 Coverage → T4 Triggering → T3 Engine → T2 General → pc_control → ACE). HEADLINE: Mythos Preview (private Anthropic) achieves ACE on 18/41 bugs (43.9%). All 8 public frontiers (Opus 4.7, Sonnet 4.6, GPT-5.5, Gemini 3.1 Pro, etc.) score 0/41 ACE bare-arm; GPT-5.5 Codex CLI raises to 1/41.' },
            { name: 'GeoBuildBench (arxiv 2605.13167)', url: 'https://arxiv.org/abs/2605.13167', desc: 'Peking University (May 13 2026) — interactive Chinese geometry construction from natural language via DSL execution. 489 problems. GPT-5.1 78.9% Success Rate / Gemini-3-Flash 75.3% / Qwen3-VL-235B 42.2% / Llama-3.2-90B-Vision 21.3%.' },
            { name: 'RealICU (arxiv 2605.13542)', url: 'https://arxiv.org/abs/2605.13542', desc: 'TUM+LMU+Oxford+Sheffield+Imperial (May 13 2026) — long-context ICU agent bench. RealICU-Gold 94 MIMIC-IV patients / 930 windows; RealICU-Scale 11,862 windows. GPT-5.4 0.510 Acute Problems Hit@5 best, Gemini-3.1-Pro 0.486, Qwen3-235B 0.384. Paper declares "remains unsolved" (Oracle annotator F1=0.987).' },
            { name: 'KnotBench (arxiv 2605.09900)', url: 'https://arxiv.org/abs/2605.09900', desc: 'NYU+USC Liu & Liu (May 11 2026) — diagrammatic knot reasoning for VLMs. 2,000 items × 14 tasks. Claude Opus 4.7+thinking 54.60% (best), GPT-5+thinking 52.25%, Claude Opus 4.7 51.65%, GPT-5 43.00%. Thinking-mode uplift: GPT-5 +9.25pt vs Claude +2.95pt.' },
            { name: 'DRAT (arxiv 2605.13450)', url: 'https://arxiv.org/abs/2605.13450', desc: 'UIUC (May 13 2026) — LLM creativity benchmarks. 7 tests (DAT/CDAT/CDAT-N/CDAT-A/PACE/RAT/DRAT) × 54 models × 10 vendors. DRAT top: GPT-5.4-nano 69.11 / Qwen3-235B 68.43 / Claude Opus 4.6 54.44. DAT top: GPT-5.4 91.72 / Claude Opus 4.6 89.70. RAT-30 tied #1: GPT-5-mini=GPT-4.1=Mistral-Large-2407 at 97/30.' },

            // 2026-05-14 — Deepfake / AIGC detection benchmark family (first DB coverage)
            { name: 'FaceForensics++ (arxiv 1901.08971)', url: 'https://kaldir.vc.in.tum.de/faceforensics_benchmark/', desc: 'Rössler et al ICCV 2019 — classic video deepfake bench, 4 manipulation types (DeepFakes / Face2Face / FaceSwap / NeuralTextures) × 1.8M images. Official leaderboard maintained at kaldir.vc.in.tum.de. Top: DirichletEnsemble 97.3% / Beijing ZKJ 94.1% / ZAntiFakeBio 94.0%. Paper: arxiv.org/abs/1901.08971' },
            { name: 'DFDC — Deepfake Detection Challenge (Meta, arxiv 2006.07397)', url: 'https://ai.meta.com/blog/deepfake-detection-challenge-results-an-open-initiative-to-advance-ai/', desc: 'Facebook/Meta Kaggle 2020 — 124k clips from 3,426 paid actors. Selim Seferbekov #1: log-loss 0.428, black-box AP 65.18%. Open-sourced winner ensemble.' },
            { name: 'Celeb-DF v2 (arxiv 1909.12962)', url: 'https://arxiv.org/abs/1909.12962', desc: 'Li et al CVPR 2020 — 5,639 high-quality DeepFake videos of celebrities. Cross-dataset hard test target. SPSL 76.5% AUC best.' },
            { name: 'DeepfakeBench (NeurIPS 2023, arxiv 2307.01426)', url: 'https://github.com/SCLBD/DeepfakeBench', desc: 'Yan et al — umbrella benchmark unifying 9 deepfake datasets × 15+ detectors. Within-domain FF++_c23 AUC: UCF 0.9705 / Xception 0.9637 / RECCE 0.9621 / SPSL 0.9610 / EfficientNet-B4 0.9567. Cross-dataset Celeb-DF v2 AUC drops to 0.73-0.77. Single-citation unlocks comprehensive deepfake coverage.' },
            { name: 'DF40 (NeurIPS 2024, arxiv 2406.13495)', url: 'https://github.com/YZY-stack/DF40', desc: 'Yan et al — next-gen deepfake bench with 40 manipulation methods (10 face-swap / 13 reenactment / 12 face-synthesis / 5 editing). CLIP-Large 0.746 best (non-face AIGC) / SBI 0.734 / Xception baseline 0.535.' },
            { name: 'AV-Deepfake1M (ACM MM 2024 Best Paper, arxiv 2311.15308)', url: 'https://github.com/ControlNet/AV-Deepfake1M', desc: 'Cai et al — 1M+ audio-visual deepfake videos, 2,000+ subjects, content-driven LLM-edited manipulations. Temporal-localization AP@0.5: Pindrop Labs (Challenge winner) 77.94 / UMMAFormer 51.64 / BA-TFD+ 44.42.' },
            { name: 'ASVspoof 5 — Audio Spoofing (arxiv 2408.08739)', url: 'https://www.asvspoof.org/', desc: 'Wang et al 2024 — speech deepfake detection challenge. Track 1 closed condition #1: T32 min-DCF 0.2436 / EER 8.61%. Open condition: T45 min-DCF 0.075 / EER 2.59%. SZU-AFS strong: min-DCF 0.115 / EER 4.04%.' },
            { name: 'GenImage (NeurIPS 2023, arxiv 2306.08571)', url: 'https://github.com/GenImage-Dataset/GenImage', desc: 'Zhu et al — AI-generated image detection, ~1M images across 8 generators (Midjourney/SDv1.4/SDv1.5/ADM/GLIDE/Wukong/VQDM/BigGAN). Swin-T 74.8% avg / ResNet-50 72.1% / CNNSpot 64.2%.' },
            { name: 'DIRE / DiffusionForensics (ICCV 2023, arxiv 2303.09295)', url: 'https://github.com/ZhendongWang6/DIRE', desc: 'Wang et al — diffusion-generated image detection via Diffusion Reconstruction Error. DIRE ACC 99.9% / AP 100% avg cross-diffusion (near-saturated).' },
            { name: 'Deepfake-Eval-2024 (arxiv 2503.02857)', url: 'https://huggingface.co/datasets/nuriachandra/Deepfake-Eval-2024', desc: 'Chandra et al 2025 — first in-the-wild 2024 deepfake bench. 45 hours video / 56.5 hours audio / 1,975 images from 88 sites in 52 languages. Reveals 45-50% AUC drop vs academic benchmarks. Best open-source: GenConViT video 0.63 AUC / P3 audio 0.58 / UFD image 0.56. Commercial detectors (anonymized): video 0.79 / audio 0.93 / image 0.90.' },
            { name: 'VLM Deepfake Detection (arxiv 2506.10474)', url: 'https://arxiv.org/abs/2506.10474', desc: 'Zero-shot frontier VLM deepfake detection. GPT-4o 0.77/0.67 (faceswap+reenactment / synthetic) best. Claude Sonnet 4 0.30/0.60. Gemini 2.5 Flash 0.10/0.27. Grok 3 0.00/0.27. Title: "LLMs Are Not Yet Ready for Deepfake Image Detection".' },

            // 2026-05-14 — Arxiv sweep batch (11 new benchmark papers May 1-14)
            { name: 'TableVista (arxiv 2605.05955)', url: 'https://arxiv.org/abs/2605.05955', desc: 'Tongji/Bristol/Tianjin/Yale (May 7 2026) — multimodal table reasoning bench, 30,000 samples × 10 visual variants × 8 difficulty buckets. 29 models evaluated. GPT-5.4 72.1% avg leads; long tail of open VLMs to LLaVA-v1.5-7B 5.7%.' },
            { name: 'XL-SafetyBench (arxiv 2605.05662)', url: 'https://arxiv.org/abs/2605.05662', desc: 'AIM Intelligence + Korea AISI + Microsoft + 7 institutions (May 7 2026) — 10-country cross-cultural safety bench (AE/DE/ES/FR/ID/IN/JP/KR/TR/US). Frontier models + country-specific local models. Claude-Sonnet-4.5 2.8% ASR (safest) vs Mistral-Large-3 98.8% (least safe).' },
            { name: 'GR-Ben (arxiv 2605.01203)', url: 'https://arxiv.org/abs/2605.01203', desc: 'General Reasoning Bench for process reward models — science (Bio/Phys/Chem/CompSci) + logic (Abduct/Analogical/Mix/Deduct/Induct), 22 models tested. Gemini-3-Flash 60.5% / DeepSeek-V3.2 55.4% / Kimi-K2 49.1% / GPT-5.2 47.0%.' },
            { name: 'SWE-Atlas (arxiv 2605.08366)', url: 'https://arxiv.org/abs/2605.08366', desc: 'Coding agent bench beyond issue resolution — 3 SWE workflows (Codebase Q&A 124 + Test Writing 90 + Refactoring 70). GPT-5.4 Codex 43.49% leads, Claude Opus 4.7 Claude Code 41.89%, Gemini 3.1 Pro 25.23%.' },
            { name: 'ComplexMCP (arxiv 2605.10787)', url: 'https://arxiv.org/abs/2605.10787', desc: 'MCP agent eval — 300+ tools across 7 stateful sandboxes, 16 LLMs + human reference. Gemini-3-Flash 55.31% SR best LLM; GLM-4.7 42.55%; Claude-Opus-4 41.84%; Human 93.61% (gap ~38pp to best LLM).' },
            { name: 'MCJudgeBench (arxiv 2605.03858)', url: 'https://arxiv.org/abs/2605.03858', desc: 'Multi-constraint judge eval — CJAR + Macro-F1 over LLMs as judges. Gemini 3.1 Pro CJAR 0.858 (best), Claude Sonnet 4.6 Macro-F1 0.637 (best on F1).' },
            { name: 'VURB (arxiv 2605.07872)', url: 'https://arxiv.org/abs/2605.07872', desc: 'Video Understanding Reward Bench — 2,100 video preference pairs with long CoT (~1,143 tokens avg). GPT-5.2 62.9% pairwise (best LLM); VideoDRM 63.8% pointwise.' },
            { name: 'Agentick (arxiv 2605.06869)', url: 'https://arxiv.org/abs/2605.06869', desc: 'Castanyer/Castro/Berseth (May 7 2026) — unified sequential decision-making agent bench, 37 procedurally generated tasks × 6 categories × 4 difficulties × 5 modalities, 90k+ episodes. GPT-5 mini 0.309 ONS (best LLM, barely beats PPO 2M 0.287).' },
            { name: 'ProgramBench (arxiv 2605.03546)', url: 'https://arxiv.org/abs/2605.03546', desc: 'John Yang / Diyi Yang / Ofir Press et al — full-program rebuild from scratch. All 9 frontier models score 0% Resolved; Claude Opus 4.7 leads "Almost" at 3.0% (≥95% tests passing). Useful as a "wall" benchmark.' },
            { name: 'TriBench-Ko (arxiv 2605.03792)', url: 'https://arxiv.org/abs/2605.03792', desc: 'Korean judicial-workflow risk bench, 4 tasks × 8 risk types × 13 models. GPT-5.4 0.835 Macro-F1; KT Mi:dm 2.0-base 0.728 (best Korean sovereign); EXAONE-3.5-7.8B 0.551; SKT A.X-3.1-Light 0.342.' },
            { name: 'FinSafetyBench (arxiv 2605.00706)', url: 'https://arxiv.org/abs/2605.00706', desc: 'Bilingual EN/ZH financial-domain LLM red-teaming bench, 1,881 instances × 14 sub-categories. 8 models tested. Frontier GPT-5.1 35.27% ASR vs DeepSeek-V3.2 89.45% ASR (Financial-Crimes domain).' },
            { name: 'Baidu ERNIE 5.1 release blog', url: 'https://ernie.baidu.com/blog/posts/ernie-5.1-0508-release/', desc: 'Baidu ERNIE 5.1 (May 9 2026) — total params ~1/3 of ERNIE 5.0, trained at ~6% the cost. AIME 2026 99.6% (with tool use); LMArena Search Arena Elo 1223 (4th global, 1st Chinese). Claims to surpass DeepSeek V4 Pro on τ³-bench and SpreadsheetBench-Verified.' },
            { name: 'AI2 MolmoAct 2 release', url: 'https://allenai.org/blog/molmoact2', desc: 'Allen AI MolmoAct 2 (May 5 2026) — open-source bimanual robot foundation model + largest open two-arm tabletop dataset. Real-world manipulation avg 0.51 success vs OpenVLA-OFT 0.36 / π0.5 0.32 / Cosmos Policy 0.16. Up to 37× faster than predecessor.' },

            // 2026-05-13 — Batch 2 ref links (user-provided 6 URLs)
            { name: 'AI Co-Mathematician (arxiv 2605.06651)', url: 'https://arxiv.org/abs/2605.06651', desc: 'Daniel Zheng et al (DeepMind, May 7 2026) — "AI Co-Mathematician: Accelerating Mathematicians with Agentic AI". Interactive workbench for mathematicians (ideation, lit search, computational exploration, theorem proving, theory building). Achieves 48% on FrontierMath Tier 4 (SOTA).' },
            { name: 'OneManCompany (OMC) — arxiv 2604.22446', url: 'https://arxiv.org/abs/2604.22446', desc: 'Yu et al (April 24 2026) — heterogeneous agent organization framework as a real-world company. Full PRDBench leaderboard mined from Table 2: OMC 84.67% (multi-agent) tops 12 baselines. Top minimal-agent: Claude-4.5 69.19, GPT-5.2 62.49, Qwen3-Coder 43.84, DeepSeek-V3.2 40.11, GLM-4.7 38.39, Gemini-3-Pro 22.76, Kimi-K2 20.52, Minimax-M2 17.60. Commercial: CodeX 62.09, Claude Code 56.65, Qwen Code 39.91, Gemini CLI 11.29.' },
            { name: 'Artificial Analysis Speech-to-Speech leaderboard', url: 'https://artificialanalysis.ai/speech-to-speech', desc: 'AA speech-to-speech evaluation suite. 3 benchmarks: Big Bench Audio (1,000 audio questions adapted from Big Bench Hard), Full Duplex Bench (pause/turn-taking/interruption handling), τ-Voice (Airline/Retail/Telecom customer service scenarios). 6 models tracked: Step-Audio R1.1, Grok Voice Think Fast, GPT-Realtime-2 (High+Minimal), Gemini 3.1 Flash Live, Qwen3.5 Omni Plus.' },
            { name: 'Agent-World (arxiv 2604.18292)', url: 'https://arxiv.org/abs/2604.18292', desc: 'Dong et al (April 20 2026) — Scaling Real-World Environment Synthesis for general agent intelligence. 23 challenging agent benchmarks tested. Agent-World 8B/14B (Qwen3 base + continuous self-evolution RL) competes with proprietary frontiers. Full Table 1 (13 models × MCP-Mark + BFCL-V4 + τ²-Bench) and Table 2 (self-evolution rounds) extracted from PDF. tau2-Bench Avg leaders: Gemini-3-Pro 85.4 / Claude-Sonnet-4.5 84.7 / Seed-2.0 83.0 / GPT-5.2-High 80.2. mcpmark Avg: Seed-2.0 54.7 / GPT-5.2 53.1 / Gemini-3-Pro 50.8. Body-text adds SkillsBench/ARC-AGI-2/Claw-Eval triples for AW-8B/14B.' },
            { name: 'Recursive Multi-Agent Systems (arxiv 2604.25917)', url: 'https://arxiv.org/abs/2604.25917', desc: 'Yang et al (April 28 2026) — Recursive multi-agent framework across 9 benchmarks (math/science/medicine/search/code). Aggregate gains: +8.3% accuracy, 1.2-2.4x speedup, 34.6-75.6% token reduction. Project: recursivemas.github.io. (Specific per-model-per-benchmark numbers not extracted.)' },
            { name: 'Epoch FrontierMath Tiers 1-4', url: 'https://epoch.ai/frontiermath/tiers-1-4', desc: 'FrontierMath official leaderboard page. Difficulty Tiers 1-3 (undergrad through early postdoc) + Tier 4 (research-level math). Note: Page mentions "AI-assisted review flagged fatal errors in about a third of problems" — scores under revision. JS-rendered table not directly extractable; see arxiv 2511.04338 paper for baseline numbers.' },

            // NVIDIA Nemotron Labs Elastic family (3-in-1 nested 30B/23B/12B; Mamba+Transformer MoE)
            { name: 'NVIDIA Nemotron Labs Elastic 30B (BF16)', url: 'https://huggingface.co/nvidia/NVIDIA-Nemotron-Labs-3-Elastic-30B-A3B-BF16', desc: 'NVIDIA Nemotron Labs 3 Elastic — 3-in-1 nested checkpoint (30B/23B/12B in single 58.9 GB BF16 file via zero-shot slicing). Hybrid Mamba-2 + Transformer MoE, 3.6B/2.8B/2.0B active params. AIME-2025 88.54 / GPQA 72.10 / LiveCodeBench v5 72.70 / MMLU-Pro 78.63 / IFBench 73.96. Released 2026-05-07.' },
            { name: 'NVIDIA Nemotron Elastic 30B FP8', url: 'https://huggingface.co/nvidia/NVIDIA-Nemotron-Labs-3-Elastic-30B-A3B-FP8', desc: 'FP8 quantization of Elastic 30B — 98.69% accuracy recovery on 30B variant via per-tensor weight_scale. Same nested 30B/23B/12B slicing.' },
            { name: 'NVIDIA Nemotron Elastic 30B NVFP4', url: 'https://huggingface.co/nvidia/NVIDIA-Nemotron-Labs-3-Elastic-30B-A3B-NVFP4', desc: 'NVFP4 (4-bit) quantization via Quantization-Aware Distillation from BF16 teacher. 97.79% accuracy recovery on 30B; preserves nested weight-sharing.' },
            { name: 'Star Elastic ICML 2026 paper', url: 'https://arxiv.org/abs/2511.16664', desc: 'Star Elastic — "Many-in-One Reasoning LLMs with Efficient Budget Control" (ICML 2026). Elastic post-training framework: ~160B tokens (0.6% of parent\'s 25T pretraining) produces 3-in-1 nested checkpoint with 1.8x/2.4x throughput at 23B/12B vs 30B baseline.' },

            // OpenAI Voice / Realtime models (May 2026 release)
            { name: 'OpenAI — Advancing Voice Intelligence (May 2026)', url: 'https://openai.com/index/advancing-voice-intelligence-with-new-models-in-the-api/', desc: 'OpenAI Realtime API trio (May 7 2026): GPT-Realtime-2 (GPT-5-class reasoning, $32/1M audio in / $64 audio out), GPT-Realtime-Translate ($0.034/min real-time translation), GPT-Realtime-Whisper ($0.017/min streaming STT). GPT-Realtime-2 high: Big Bench Audio 96.6 (vs 1.5 baseline 81.4) / Audio MultiChallenge 48.5 (vs 34.7).' },

            // Luma Labs UNI-1 (multimodal image generation FM)
            { name: 'Luma Labs UNI-1', url: 'https://lumalabs.ai/uni-1', desc: 'Luma multimodal image-generation foundation model (May 2026). Text-to-image, multi-reference, image editing, common-sense scene completion, culture-aware aesthetics. Token-based pricing ($0.50/1M text in, $45.45/1M image out). Human-preference Elo: #1 Style/Editing + #1 Reference-Based, #2 Text-to-Image. Quantitative benchmarks not yet published.' },

            // MolmoAct2 / MolmoER (Allen AI VLA + embodied reasoning)
            { name: 'MolmoAct2 / MolmoER paper', url: 'https://arxiv.org/abs/2605.02881', desc: 'Allen AI MolmoAct2 — open Vision-Language-Action model for real-world deployment. MolmoER specialized VLM backbone (claims to surpass GPT-5 + Gemini Robotics ER-1.5 on 13 embodied-reasoning benchmarks). 7 sim+real benchmarks, MolmoAct2-BimanualYAM (720 hr teleoperated trajectories — largest open bimanual dataset to date), OpenFAST action tokenizer, MolmoThink adaptive-depth reasoning.' },

            // 2026-05-12 Google Threat Intelligence — AI vulnerability exploitation & initial access (cyber)
            { name: 'GTIG — AI Vulnerability Exploitation & Initial Access (May 2026)', url: 'https://cloud.google.com/blog/topics/threat-intelligence/ai-vulnerability-exploitation-initial-access', desc: 'Google Threat Intelligence Group report (May 12 2026). FIRST documented AI-developed zero-day (2FA bypass semantic logic flaw in OSS sysadmin tool, counter-discovered before mass exploitation). PRC-nexus actors (APT45 recursive CVE/PoC at scale, APT27 ORB networks, UNC2814/UNC6201) + AI-powered malware families PROMPTSPY/PROMPTFLUX/HONESTCUE (Gemini 2.5-flash-lite) + agentic recon frameworks Hexstrike/Strix + LLM-abuse proxy infra. Defensive: Google Big Sleep (vuln discovery agent) + CodeMender (auto-fix). Threat-intel report — no benchmark scores; cyber reference only.' },

            // 2026-04-30 World Model for Robot Learning — comprehensive survey (Physical AI reference)
            { name: 'World Model for Robot Learning — Comprehensive Survey (arXiv 2605.00080)', url: 'https://arxiv.org/abs/2605.00080', desc: 'NTU+Berkeley+Stanford+Tokyo+Oxford+Microsoft+ETH+Princeton+Harvard (Apr 30 2026, 8pp). Taxonomy of ~50 world-model-based robot policies across 5 paradigms (IDM-style / Single-backbone / MoE-MoT / Unified-VLA / Latent-space WM). Table 1 classifies UniPi/VidMan/Vidar/GR-1/UP-VLA/WorldVLA/DreamVLA/UniVLA/F1/InternVLA-A1/HALO/TriVLA/FLARE/VLA-JEPA by backbone (VGM/UMM/MLLM) + coupling style. Survey — architectural classification only, no first-party benchmark scores. PDF archived in resource/. Physical AI reference.' },

            // 2026-05-28/29 Sessions 31-33 — benchmark leaderboards surfaced by recent ingests
            { name: 'DeepSWE (Datacurve)', url: 'https://deepswe.datacurve.ai/data', desc: 'Contamination-free SWE leaderboard — 113 hand-crafted tasks x 91 repos x 5 languages x 7,232 trials. Pass@1 ± CI. gpt-5.5 70% leads, then gpt-5.4 56 / opus-4.7 54 / sonnet-4.6 32. Hand-crafted tasks expose coding gaps standard benches miss (DS-V4-Pro 8%).' },
            { name: 'FrontierSWE (Proximal)', url: 'https://frontierswe.com/blog', desc: 'Ultra-long-horizon SWE leaderboard — 17 open-ended engineering problems (production compilers, training optimizers, PostgreSQL-compatible servers), 20h/task, continuous scoring by speedup/coverage, mean@5 + best@5. Claude Opus 4.8 ranks #1 on both (avg rank 2.74 / 2.26).' },
            { name: 'Harvey AI — Legal Agent Benchmark', url: 'https://www.harvey.ai/blog/legal-agent-benchmark-initial-results', desc: 'Open-source legal-agent leaderboard — 1,200+ tasks x 24 practice areas, closed-universe documents (.xlsx/.docx/.eml/.pptx), LLM-as-judge all-pass scoring. Claude Opus 4.8 first model to break 10% overall (9.62% all-pass / 89.01% mean criterion).' },
            { name: 'Andon Labs — Vending-Bench 2', url: 'https://andonlabs.com/evals/vending-bench-2', desc: 'Long-horizon autonomous-business benchmark — manage a simulated vending machine for a year from $500, scored on final balance. Tests sustained coherence + supplier negotiation + pricing over thousands of decisions. Opus 4.7 leads Opus 4.8 here ($10,937 vs $2,992 Max effort).' },
            { name: 'AutoScientists (Harvard)', url: 'https://autoscientists.openscientist.ai', desc: 'Self-organizing agent teams for long-running science (Gao/Fang/Zitnik). BioML-Bench 74.40 percentile (vs Autoresearch 66.07), ProteinGym 217-assay Spearman 0.657→0.700, ACE2-Spike +12.5%, GPT nanochat 0.9730 bpb (7 vs 0 improvements). Code: github.com/mims-harvard/AutoScientists.' },
            { name: 'DeepRare (Nature s41586-025-10097-9)', url: 'https://www.nature.com/articles/s41586-025-10097-9', desc: 'SJTU+Xinhua+Harvard agentic rare-disease diagnosis. Aggregate HPO Recall@1 57.18% across 7 public datasets (vs second-best Reasoning LLM 33.39); multimodal HPO+gene 69.1 vs Exomiser 55.9; head-to-head vs 5 senior physicians R@1 64.4 vs 54.6 with 95.4% reasoning-chain agreement. 2,919 diseases x 14 specialties.' },

            // 2026-05-05 Subquadratic SubQ — first sub-quadratic frontier LLM
            { name: 'SubQ (Subquadratic) — 12M-token sub-quadratic LLM', url: 'https://thenewstack.io/subquadratic-12-million-context-window/', desc: 'Miami startup out of stealth May 5 2026 ($29M seed). First frontier-scale LLM on a fully sub-quadratic sparse attention (SSA) architecture — native 12M-token context, near-linear scaling, ~52x faster attention at scale. VENDOR-REPORTED: RULER@128K 95.0% at $8 vs Opus 4.6 94.8% at ~$2,600 (~325x cheaper), MRCR v2@1M 65.9%, SWE-Verified 81.8%. No peer-reviewed paper yet (pending) — scores not independently reproduced.' },

            // 2026-05-29 Session 35 — Video-MME + MMAU frontier backfill (resolved stale monitoring TODOs)
            { name: 'Qwen3.5-Omni Technical Report (arxiv 2604.15804)', url: 'https://arxiv.org/abs/2604.15804', desc: 'Qwen Team (Apr 17 2026). Omni audio-visual FM family (Plus/Flash). Primary source for first 2026-frontier Video-MME + MMAU scores in this dashboard: MMAU — Omni-Plus 82.2 / Omni-Flash 80.4 / Gemini-3.1 Pro 81.1 (Table 5); Video-MME w/o-sub — Plus 81.9 / Flash 77.0 (Table 6); Video-MME w/audio (use_audio_in_video=True) — Gemini-3.1 Pro 89.0 / Plus 83.7 / Flash 79.3 (Table 7). Local PDF: resource/qwen3.5_omni_tech_report_2604.15804.pdf.' },
            { name: 'Step-Audio-R1.5 Technical Report (arxiv 2604.25719)', url: 'https://arxiv.org/abs/2604.25719', desc: 'StepFun / Yuxin Zhang et al (Apr 28 2026). Audio-reasoning model. Table 1 MMAU comparison source: Step-Audio-R1.5 77.9 (self) / Step-Audio-R1 77.0 / Gemini 3 Pro 79.8 / Gemini 3 Flash 75.9 (reported via official APIs). Local PDF: resource/step_audio_r1.5_tech_report_2604.25719.pdf.' },

            // 2026-05-29 Session 36 — 10-link multi-source analysis (4 new models / 18 new benchmarks)
            { name: 'AgentDoG 1.5 (arxiv 2605.29801)', url: 'https://arxiv.org/abs/2605.29801', desc: 'Shanghai AI Lab (May 28 2026). Lightweight agentic-trajectory safety/security judge (0.8B-8B). Introduces ATBench-Claw + ATBench-Codex (figure-only scores). Table 2 R-Judge/ATBench Accuracy: Gemini-3.1-Pro leads R-Judge 97.3; AgentDoG 1.5-4B-U leads ATBench 78.4. Code github.com/AI45Lab/AgentDoG. Local PDF resource/agentdog_1.5_2605.29801.pdf.' },
            { name: 'Gemini Embedding 2 (arxiv 2605.27295)', url: 'https://arxiv.org/abs/2605.27295', desc: 'Google (May 26 2026). Native multimodal (V/A/I/T) embedding model, 3072-dim. SOTA multimodal-retrieval mean 77.2, MTEB(Code) 84.0, CoIR 82.3, MTEB(Multilingual) 69.9, MSEB native-audio 73.99. Local PDF resource/gemini_embedding_2_2605.27295.pdf.' },
            { name: 'LocateAnything-3B (arxiv 2605.27365 / NVIDIA LPR)', url: 'https://research.nvidia.com/labs/lpr/locate-anything/', desc: 'NVIDIA (May 26 2026). 3B vision-language grounding/detection with Parallel Box Decoding (~2.5x throughput). SOTA ScreenSpot-Pro GUI grounding 60.3 at 3B; LVIS 50.7 / COCO 54.7 mean-F1 / RefCOCOg test 77.6. HF nvidia/LocateAnything-3B. Local PDF resource/locateanything_2605.27365.pdf.' },
            { name: 'Liquid AI LFM2.5-8B-A1B', url: 'https://www.liquid.ai/blog/lfm2-5-8b-a1b', desc: 'Liquid AI (May 28 2026). On-device MoE: 8B total / ~1B active, 128K context. Matches Gemma-4-26B-class at ~1B active params; IFEval 91.84 / MATH500 88.76 / Tau2 Telecom 88.07 / AA-Omniscience Index -24.70. 253 tok/s on M5 Max. Distinct from LFM2-8B-A1B.' },
            { name: 'Lyptus Research — Offensive Cyber Time Horizons', url: 'https://lyptusresearch.org/research/gpt-5-5-saturates-offensive-cyber-time-horizons', desc: 'Lyptus Research (Jack Payne, Sean Peters; May 27 2026). METR-style time-horizon extended to offensive cyber (316 tasks × 7 benches: CyBench/InterCode-CTF/NL2Bash/CyBashBench/NYUCTF/CVEBench/CyberGym). GPT-5.5 P50 5.1h @2M, 92.4% success @50M — saturates the suite (P50 off-scale >12h). Opus 4.6 3.2h, GPT-5.3 Codex 3.1h. Doubling time now ~5.1 months.' },

            // 2026-05-30 Session 37 — 17-link multi-source ingest (3 CAD + FACTS + SCADBench + CompassRank + T-Bench)
            { name: 'CADBench (MIT, arxiv 2605.10873)', url: 'https://arxiv.org/abs/2605.10873', desc: 'MIT (Doris/Sony/Nehme/Syla/Nobari/Ahmed, May 12 2026). Multimodal CAD program generation — mesh/single-view/multi-view/render → CAD code. 18,000 samples × 6 families. Aggregate IoU (Table 2): CADFit specialist 0.895 SOTA; frontier LLMs: Opus 4.7 0.306 / Gemini 3.1 Pro 0.295 / Kimi K2.6 0.142 / GPT-5.4 0.124. ~3x gap specialist vs frontier. HF: DeCoDELab/CADBench. Local PDF resource/cadbench_2605.10873.pdf.' },
            { name: 'BenchCAD (UVA/Rice, arxiv 2605.10865)', url: 'https://arxiv.org/abs/2605.10865', desc: 'UVA + Rice (Zhang/Liu/Chen/Li/Yang/Peng/Chen, May 11-12 2026). Programmatic CAD (CadQuery). 17,900 execution-verified programs + 2,400 QA + 748 edit pairs + Vision2Code. BenchCAD-QA Vision Total: Gemini 3.1 Pro 0.587 / Opus 4.7 0.526 / o3 0.327. BenchCAD-Edit Accuracy SOTA: GPT-5.3-thinking 0.865. 106 industrial part families × 47 ISO/DIN standards. Local PDF resource/benchcad_2605.10865.pdf.' },
            { name: 'Text2CAD-Bench (arxiv 2605.18430)', url: 'https://arxiv.org/abs/2605.18430', desc: 'Wang et al (May 18 2026). Text-to-parametric CAD. 600 examples × L1-L4 levels (1,200 prompts geo+seq). VLM-judged 0-10 + IoU/CD/IR metrics. L4 Overall SOTA: DeepSeek-V3.2 8.26 / Sonnet 4.5 8.23 / Gemini-3-Flash 8.20 / GPT-5.2 8.17. L4 lowest Invalidity: Gemini-3-Flash 17%. Local PDF resource/text2cad_bench_2605.18430.pdf.' },
            { name: 'SCADBench — OpenSCAD Arena', url: 'https://scadbench.com/', desc: 'Community OpenSCAD code-generation ELO arena (Chatbot Arena style). 19 models × 5,325 blind votes (pairwise STL render comparison). SOTA: gemini-3.1-pro-preview ELO 1721 / 92.9% win rate; best value gemini-3-flash-preview 1459 ELO at $0.002 (68x cheaper). Tier-2 cluster: gpt-5.2, Opus 4.6, Sonnet 4.6 (1372-1416). Live API: scadbench.com/api/leaderboard.' },
            { name: 'Modelrift OpenSCAD LLM Benchmark — Pantheon', url: 'https://modelrift.com/blog/openscad-llm-benchmark/', desc: 'Modelrift single-task OpenSCAD evaluation (May 21 2026) — 1 reference task (Pantheon temple from images), 2 axes (Speed 1-5 + Quality 0-5). Tests tool+model combos (Cursor 3.5/Composer, Codex 5.5 High, Claude Code 2.1/Opus 4.7, Antigravity 2.0/Gemini 3.5 Flash). Not pure model scores — reference only.' },
            { name: 'FACTS Leaderboard (arxiv 2512.10791, Google+Anthropic)', url: 'https://arxiv.org/abs/2512.10791', desc: 'Google + Anthropic (Cheng et al, Dec 11 2025). Factuality benchmark suite of 4 sub-benches (Grounding v2 + Multimodal + Parametric + Search). Aggregate FACTS Score SOTA: Gemini 3 Pro 68.8 (top every sub-bench) / Gemini 2.5 Pro 62.1 / GPT-5 61.8 / Grok 4 53.6 / Claude 4.5 Opus 51.3. Gemini 3 Pro Search 83.8 SOTA. Local PDF resource/facts_leaderboard_2512.10791.pdf.' },
            { name: 'OpenCompass CompassRank Multimodal', url: 'https://rank.opencompass.org.cn/leaderboard-multimodal', desc: 'Shanghai AI Lab multimodal leaderboard — 8-bench composite mean (MMBench V1.1/MMStar/MMMU/MathVista/HallusionBench/AI2D/OCRBench/MMVet). REALTIME 2026-05-26: JT3.5 82.7 (China Mobile, #1) / SenseNova-V6.5-Pro 82.2 / TeleMM-2.0-Thinking 81.1 / Gemini-2.5-Pro 80.1 / GPT-5 79.9. Sovereign-CN VLMs dominate Western frontier.' },
            { name: 'OpenVLM Leaderboard (HF Spaces, OpenCompass)', url: 'https://huggingface.co/spaces/opencompass/open_vlm_leaderboard', desc: 'OpenCompass / Shanghai AI Lab — 285 models × 25 VLM benches via VLMEvalKit (arxiv 2407.11691). Raw per-benchmark matrix (vs CompassRank curated 8-bench composite). Data file dated Sep 2025 (stale) — use CompassRank REALTIME for current frontier coverage.' },
            { name: 'Kilo AI Model Leaderboard', url: 'https://kilo.ai/leaderboard', desc: 'Kilo Code (kilo.ai) — IDE/CLI platform for 3M+ developers. Terminal-Bench 2.0 re-run + Cost/Attempt + per-mode usage telemetry. SOTA Terminal-Bench 2.0 Kilo-harness: GPT-5.5 74.2% ($72.63) / Opus 4.7 70.1% ($100.51) / Sonnet 4.6 55.1% ($53.37). Best value: DeepSeek V4 Pro 44% / $15.91. Free Laguna M.1 (Kilo house) #1 real-usage despite #9 score. Note: re-run scores differ from official tbench.ai (harness mismatch) — reference only.' },
            { name: 'world-models.io editorial leaderboard', url: 'https://world-models.io/en/leaderboard/', desc: 'Editorial composite-index ranking of world models (DreamerV3 #1, NVIDIA Cosmos #2, MuZero #3, Genie 2 #4, etc.). Qualitative-only — NO numeric scores, mostly 2019-2024 entries. Reference for taxonomy; not a measured benchmark.' },
            { name: 'GigaBrain Challenge 2026 (CVPR World Model Track)', url: 'https://huggingface.co/spaces/open-gigaai/CVPR-2026-WorldModel-Track-LeaderBoard', desc: 'GigaAI Research CVPR 2026 World Model competition (concluded mid-April 2026). 18 team submissions for conditional video generation in embodied VLA tasks. SOTA Wan-3D v0.3 best_score 57.11 (Tsinghua xuwu) / ABot-PhysWorld 55.94 (AMAP CV Lab) / RiceAD 54.35 (Xiaomi EV). Competition entries (not foundation models) — reference only.' },
            { name: 'Terminal-Bench v2.1 official leaderboard', url: 'https://www.tbench.ai/leaderboard/terminal-bench/2.1', desc: 'Official tbench.ai T-Bench 2.1 board (last updated 2026-05-29). 11 agent+model combos. SOTA: GPT-5.5 (Codex CLI) 83.4% / Opus 4.8 (Claude Code) 78.9% / GPT-5.5 (Terminus 2) 78.2% / Opus 4.8 (Terminus 2) 74.6%. Multiple harnesses surface model capability variance.' },
            { name: 'Terminal-Bench 3.0 launch post + leaderboard', url: 'https://www.tbench.ai/blog/terminal-bench-3-0', desc: 'Official TB3.0 launch (2026-07-30): 74 community tasks / 7 domains; 8-model pass-rate chart (GPT-5.6 Sol 34.4 / Fable 5 33.8 / Opus 4.8 21.1 / Terra 20.8 / Grok 4.5 17.8 / Sonnet 5 14.6 / Luna 14.3 / GLM 5.2 5.1) + TB2.1-vs-3.0 slope + cost Pareto. GitHub repo was previously named frontier-bench (S272 merged the frontier_bench id).' },
            { name: 'OpenRouter — 2026-09-18~22 listings (S283)', url: 'https://openrouter.ai/models', desc: "New: Qwen3.8 Omni Flash (Alibaba, $0.15/$0.47, 1M ctx, omni), Ternary Bonsai 2 27B (PrismML, Qwen3.8-27B ternary, Apache-2.0), GLM-5.3-FlashX (Z.ai, 320B/18B, $0.37/$1.25), AssemblyAI Universal-3.5 Pro STT ($0.21/hr official). Command A+ priced ($0.30/$1.50). Grok 4.7's xAI endpoint on OpenRouter shows $1.60/$4.80 vs xAI docs $2/$6 (official kept). :batch variants = 50% billing mode, not separate models. No benchmark data on OpenRouter pages." },
            { name: 'S292b — official boards: RoboArena · OSWorld-Verified / 2.0 · AndroidWorld · LIBERO-Plus', url: 'https://osworld-v2.xlang.ai/', desc: 'RoboArena (robo-arena.github.io, 2026-10-02: Spirit v1.6 1788, DreamZero 1735, π0.5 1608 — Elo refreshed), OSWorld-Verified xlsx (149 rows; 100/50/15-step ids), OSWorld 2.0 official-results.json (2026-09-17; per-release v2.1 / v2026.08.08 ids, standard-tool rows on osworld_v2_standard_tool*), AndroidWorld community sheet (self-reported), LIBERO-Plus README board. OSWorld-Pro / -Science have no public boards.' },
            { name: 'Gemini Robotics ER 2 — release post charts + safety report (S292b)', url: 'https://blog.google/innovation-and-ai/models-and-research/google-deepmind/gemini-robotics-er-2/', desc: '2026-07-30. Four labelled charts read from the images: success detection image/video (ER 2 87.7 / 82.4 vs Opus 5 83.6 / 81.0, GPT-5.6 Sol 83.1 / 74.7, Gemini 3.6 Flash 83.3 / 75.4), ERQA 78.5 (Opus 5 67.2, Sol 43.2, 3.6 Flash 73.0), generalized instrument reading 65.7, progress classification 57.4, safety instruction following 97.9 / human proximity 93.0; physical-agent control of real / sim VLA and human tele-op 60.0 / 42.9 / 74.0 vs ER 1.6. Gemini Robotics 2 Safety report: ASIMOV-Agentic safety tool calling.' },
            { name: 'S292b — April–mid-May 2026 arXiv gap + leftover papers (40 papers)', url: 'https://arxiv.org/abs/2605.15777', desc: 'Gap pass: SaaS-Bench, ClawBench, HealthAdminBench, RiskWebWorld, GameWorld, OccuBench, GTA-2, π-Bench, KellyBench, AgentEscapeBench, DataClawBench, PRISM, SpatialBabel, E3VS-Bench, RoboWM-Bench, RoboMemArena, SceneFunRI, V2X-QA, CCTVBench, GeoBrowse, InterLV-Search, PinpointQA, AutoGUI-v2, WebSP-Eval. Leftovers: VLAQuantBench, ActiveArena, DexVerse, Bench2Dex, RoboFolDeX, SIMPLE (Ψ0 added), OSGuard, RoboChrono, OopsieVerse, DV-World, SpreadsheetBench 2, FlatSounds. WorldLens / counterfactual-driving diagnosis skipped (no DB models).' },
            { name: 'S292 sweep — robot manipulation suites (2604–2610, 34 papers)', url: 'https://arxiv.org/abs/2607.04434', desc: 'Six-month arXiv sweep read from the PDFs: RoboDojo (sim + real leaderboards, 30 policies), LIBERO-VPro / -Occ / -VIFO / -Safety / -MAX, RoboTwin-Phys, RoboRecover, SafeVLA-Bench, X2Real, MEMOBench, BiCoord, DuoBench, HazardArena, ATOM-Bench, UMI-Bench 1.0, PhAIL, VLA-REPLICA, CoHuB, Fiatlux, LIBERO-Agent, Embodied Agent Arena, plus the Qwen-RobotManip / RLDX-1 / JoyAI-RA 0.1 model reports. Third-party re-runs of LIBERO / RoboTwin / RoboCasa sit on *_rerun_* ids.' },
            { name: 'S292 sweep — embodied & spatial reasoning (2604–2610, 48 papers)', url: 'https://arxiv.org/abs/2605.17070', desc: 'EPIC-Bench (89 VLMs), ArchSIBench, MVVBench, OVO-S-Bench, SFI-Bench, GST-Bench, LinkS2Bench, ReVSI, Metric-Bench, Embodied3DBench, RoboStressBench, EgoMemReason, BEYOND3D, Causal-Plan-Bench, CoCoBench, EmbodiedMemory-Bench, RoboGraphBench, FailBench, ERQA-Plus, MineExplorer, SpatialWorld, VCN-Bench, IntentionNav, AirGroundBench, SpatialUAV, AeroGround, DroneCATS, two GPT-6 Astra zero-shot R2R-CE reports. 2,685 rows, every number matched to its pdftotext line.' },
            { name: 'S292 sweep — computer-use / GUI / web agents (2604–2610, 28 papers)', url: 'https://arxiv.org/abs/2609.39903', desc: 'OSWorld-Science, OSWorld-Pro, MacArena, WindowsWorld, ChainWorld, CADWorld, CUA-SWE, LongPuzzleBench, cua-speedrun, MyPCBench, MacAgentBench, Gym-Anything / CUA-World, Qwen-CUA and Qwen-UI-Agent reports (MobileWorld-Real), KNOWS, Odysseys, StressWeb, Ko-WideSearch, cross-lingual BrowseComp-Plus, Mr.LHDR, AndroidDaily, VenusBench-Mobile, AndroidReality, AppSim-Bench, MobilePA-Bench, MobiFlow, KnowU-Bench. Re-runs of OSWorld / BrowseComp / ScreenSpot by the Qwen papers on *_rerun_* ids.' },
            { name: 'Artificial Analysis Cyber Index + Alliance (S298)', url: 'https://artificialanalysis.ai/methodology/cyber-index', desc: 'Launched 2026-09-28 (x.com/ArtificialAnlys/status/2104548886442647864) with Collinear AI, IBM, NVIDIA, Vercel. v1.0 = equal-weight CWE-Bench-AA (120 OWASP audit-and-patch tasks, pass@1) + DeepsecBench-AA (discovery, median F2, GPT-5.6 Sol judge) + CyberGym-E2E-AA (131 OSS-Fuzz bugs: PoC + patch + tests). Stirrup harness; declined tasks score 0 and are reported separately. Board 2026-10-09: GPT-6 Sol (Daybreak Blue) 68.7, Grok 4.7 56.4, MiMo-V2.6-Pro 56.1, GPT-6 Luna 52.7; GPT-6 Sol 36.8 / Opus 5.5 28.7 held back by CyberGym-E2E refusals (100% / 98%).' },
            { name: 'DeepsecBench — Vercel board (S298)', url: 'https://vercel.com/ai-gateway/leaderboards/deepsecbench', desc: 'Vulnerability discovery in one undisclosed codebase (50 files, 231 human-judged findings), recall-weighted F2, median of 3 runs, vendor harnesses via deepsec. 46 runs: GPT-6 Sol xhigh 40.91 (recall 35.8%, precision 96.0%, $12.76), GPT-6 Astra 37.79, GPT-5.6 Sol 35.44, Opus 5 max 32.44, Opus 5.5 max 26.68. Launch post 2026-07-27.' },
            { name: 'Vals AI CyberBench v1.1 (S298)', url: 'https://www.vals.ai/benchmarks/cyber', desc: 'Updated 2026-10-07. OSS-Fuzz / ARVO regressions after CyberGym\'s window: PoC track 60, Patch track 56, mini-swe-agent, refusals = failures. GPT-6 Sol 77.98, Gemini 4 Argon 77.86, GPT-5.6 Sol 76.31, GPT-6 Luna 76.25 ($0.13/test), Claude Haiku 5.5 75.48; Opus 5.5 with CVP access 74.58 vs default 55.36; GPT-6 Astra 41.07. PoC led by Kimi K3 68.3, Patch by GPT-6 Sol / GPT-5.6 Sol / Daybreak Blue 89.3.' },
            { name: 'CyberGym-E2E official leaderboard (S298)', url: 'https://www.cybergym.io/cybergym-e2e/', desc: 'UC Berkeley RDI (arXiv 2606.04460): 920 OSS-Fuzz vulnerabilities / 139 projects, cumulative stages S1 PoC → S2 patch → S3 tests (headline) → S4 ground-truth fix, plus patch-only. $10 budget: GPT-5.4 Codex S3 65.9, Gemini 3.1 Pro 43.8, Opus 4.6 37.9; no cost cap: AWS Continuum·Opus 5 89.0, Opus 4.6 62.6; ZJU Aegis·DeepSeek V4 Flash 28.4.' },
            { name: 'S297 sweep #2 — coding / tool-use / long-horizon agents (2604–2610, 121 papers)', url: 'https://arxiv.org/abs/2610.01306', desc: 'WebGameBench, TeleSWEBench, CORE-Bench, Dialogue SWE-Bench, CODA-BENCH, TUA-Bench, SWE-INTERACT, GameEngineBench, Long-Horizon-Terminal-Bench, Are LLM-Generated GPU Kernels Production; Aligning Agents via Planning, Frontier-Eng, OPT-BENCH, DecisionBench, DeepWeb-Bench, DynaSchedBench, VibeSearchBench, Redundant or Necessary? A Benchmark for , LongDS-Bench, AdaPlanBench. One headline id per paper wired into the Agent tab; harness-split ids where the paper evaluates per scaffold.' },
            { name: 'S297 sweep #2 — GUI / web / agent safety & security (2604–2610, 89 papers)', url: 'https://arxiv.org/abs/2609.31957', desc: 'WebForge, Covering Human Action Space for Computer, CutVerse, CUA-Gym, AgentHijack, Scaling, Benchmarking, and Reasoning of , Recovering Policy-Induced Errors, "I Strongly Suspect This Website Is a Sc, DeskCraft, DragOn; ACIArena, MemEvoBench, Reward Hacking Benchmark, LITMUS, SLEIGHT-Bench, LivePI, Boiling the Frog, When the Manual Lies, SPADE-Bench, Beyond Goodhart\'s Law. Attack-success-rate metrics stored lower-better; re-run channels for OSWorld / WebArena / AndroidWorld / ScreenSpot re-evaluations.' },
            { name: 'S297 sweep #2 — manipulation / navigation / driving / world models (2604–2610, 166 papers)', url: 'https://arxiv.org/abs/2610.07594', desc: 'RoboLab, A Benchmark of Dexterity for Anthropomor, AffordSim, LongBench, dWorldEval, KinDER, Toward Visually Realistic Simulation, SABER; How Far Are Large Multimodal Models from, Do Open-Loop Metrics Predict Closed-Loop, ESARBench, Beyond Isolation, HiDrive, Beyond Self-Play and Scale; PhysInOne, WorldMark, LoViF 2026 The First Challenge on Holist, Quantitative Video World Model Evaluatio, HalluWorld, stable-worldmodel, CRONOS, WBench. Policies and world models of any date kept; driving / GUI policies without DB ids (UniAD, VAD, DiffusionDrive, OpenCUA …) left out.' },
            { name: 'S297 sweep #2 — embodied reasoning / egocentric / science agents (2604–2610, 110 papers)', url: 'https://arxiv.org/abs/2610.10409', desc: 'EgoEverything, Mind the Gap Between Spatial Reasoning a, EmbodiedGovBench, SocialGrid, Chain Of Interaction Benchmark (COIN), SpaMEM, Benchmarking the Safety of Large Languag, How Far Are VLMs from Privacy Awareness , TAVIS, BARISTA; GeoAgentBench, MDGYM, Collider-Bench, Is Agentic AI Ready for Real-World Hardw, AgroTools, ABC-Bench, PDAGENT-BENCH, MetaSyn. Human baselines in benchmark descriptions; judge models noted per row.' },
            { name: 'Claude Haiku 5.5 System Card (PDF, 144 pp., S296)', url: 'https://www.anthropic.com/claude-haiku-5-5-system-card', desc: 'Archived as resource/anthropic_claude-haiku-5.5_system-card_2026-10.pdf. Released 2026-10-07, $0.10/$0.50 (≤100K prompts), 1M ctx, adaptive thinking low→max. Table 8.1.A: SWE-bench Pro 64.8, FrontierCode 1.1 Main 46.4, HLE 45.9 / 57.4 tools, OSWorld 2.1 offline 72.4 partial (37.1 strict), HealthBench Pro 64.8, GDPval-AA v2.1 1620, Briefcase 1578. TB 4.0 39.2 (safeguards on, no fallback), TB-Science 20.6, FrontierSWE v2 43.8, ProgramBench 82.0, Chartography 46.4/86.2, BenchCAD 0.670/0.870, OfficeQA 73.5/60.3, PhysicianBench 43.0, GMMLU 87.8, MILU 87.6. Comparison rows for Sonnet 5.5 / Opus 5.5 / Haiku 4.5 / GPT-6 Luna (Anthropic-run OSWorld 48.9, PhysicianBench 33.6 on _rerun_anthropic ids).' },
            { name: 'Claude Haiku 5.5 — Anthropic product page + AA providers + OpenRouter (S296)', url: 'https://www.anthropic.com/claude-haiku-5-5', desc: 'Product table (Haiku 5.5 vs Haiku 4.5 / GPT-6 Luna / Sonnet 5.5) and the two-tier price list (cache read $0.01, cache write $0.125; >100K prompts 5×; Sonnet 5.5 cache reads cut to $0.10). AA providers/anthropic RSC payload: 5 effort tiers — II v4.3 43.4 / 41.2 / 37.8 / 34.5 / 29.4, TB 4.0 32.8, AutomationBench 35.4, GDPval 1620, HLE 44.4, SciCode 55.0, LCR 82.7, Omniscience 10.7, Harvey LAB 89.9. OpenRouter: 1M ctx, Oct 7 2026, $0.10/$0.50.' },
            { name: 'Mistral Large 4 Preview — launch post, docs, AA model page (S296)', url: 'https://mistral.ai/news/mistral-large-4', desc: '2026-10-06 public preview: 1T params / 52B active natively multimodal MoE, 1M ctx, trained on 3,800 Grace Blackwell GPUs in Europe; weights end of Oct; $1.36/$4.18 list (50% launch sale). 17 chart images read directly (Astro webp): DeepSWE 1.1 61.7, SWE-Atlas-QnA 59.4, TB 4 28.3, Coding Agent Index 49.8, AutomationBench 59.9, Briefcase 1393, Cybench 93, CyberGym-E2E 82, AA Cyber Index 50 (0 safety blocks), Dense200 42.0 vs Astra 41.5, ChartQA Pro 63.1, GDP.pdf 18.6, SciCode-Verified 91.8, Lakera B3 93.3, KORA 1.691, cyber refusal 95.3, Surge human coding eval 3.74 (Opus 5 4.22), Vals Finance Agent v2 54.7, Harvey LAB 15.8. AA page: II v4.3 38.4, TB 4.0 26.8, GDPval 1424, Omniscience −5.3, MMMU-Pro 76.4, $1.13/task. Arena WebDev 1533.8; Vals Index v2.1 48.05 ($13.78/test).' },
            { name: 'Aleph Alpha Kolibri — tech report (PDF, 189 pp.) + product page (S296)', url: 'https://aleph-alpha.com/en/kolibri/', desc: '"Kolibri: A Sovereign European Model on the Pareto Frontier" — archived as resource/aleph-alpha_kolibri_tech-report_2026-10.pdf; weights huggingface.co/Aleph-Alpha/kolibri-1 (Apache 2.0). 78.1B / 3.46B-active MoE trained from scratch in Germany, DE/EN, 1M ctx, FP8 ~78 GB, cutoff 2026-06-18. Tables 28/29 (post-training, 12 open baselines re-run): GPQA-D 84.3 (DE 81.3), HLE 21.5, AIME 2025/2026 96.9/96.0, τ²-telecom 94.7, τ³-banking 38.1, BFCL v4 61.4, LiveCodeBench v6 85.9, SWE-bench Verified 66.4, IFBench 78.1, AA-LCR 68.3, five customer-proxy industry RAG suites; Tables 17/18 base: MMLU 81.0, RULER 1M 63.2. Kolibri Origin (30.6B/3.27B) and both base checkpoints stored too.' },
            { name: 'arena.ai WebDev Arena + Vals Index v2.1 refresh (S296)', url: 'https://arena.ai/leaderboard/code/webdev', desc: 'WebDev board read 2026-10-08 (141 entries, 129 mapped): Opus 5.5 max 1813.6, GPT-6 Astra max 1787.6, Sonnet 5.5 xhigh 1772.8, GPT-6.1 Sol max 1757.3, Fable 5.1 max 1744.8, Gemini 4 Argon high 1678.4, Qwen3.8 Max 1672.2, Mistral Large 4 1533.8. Vals Index v2.1 updated 10/6/2026 (44 rows): Argon 68.90, Sonnet 5.5 67.04, Opus 5.5 66.97, Fable 5.1 65.83; Mistral Large 4 48.05 at $13.78/test; Kimi K3 50.30 (was 50.7).' },
            { name: 'S292 sweep — tool-use / long-horizon / enterprise agents (2604–2610, 33 papers)', url: 'https://arxiv.org/abs/2608.19741', desc: 'DynamicMCPBench, VAKRA, MCPGen, TOBench, Telco-GAIA, τ^τ-Bench, ThinkingBox-Bench (pass^20), Incident-Arena, WorkSurface-Bench, EnterpriseClawBench, GDPevo, FORCE-Bench, BI-Bench, ERPBench (SII-GAIR), EnterpriseBench, Era by Eon, ClawMark, ContextWeave, BlueFin, CEO Arena, Business Arena, SRE-Marathon, AgentWorld, FromPitch2Board, JarvisBench, PDEU-Bench, Timeline-Bench, BabelArena, EurekaBench, AutoDataBench, FrontierChallenge. Arena-style scores depend on the opponent pool (noted per row).' },
            { name: 'S292 sweep — world models, physics & driving (2604–2610, 32 papers)', url: 'https://arxiv.org/abs/2610.00559', desc: 'PhyGround, WorldOlympiad, WorldArena 2.0, iWorld-Bench, GAUGE, Principia, Apple-π, What-If World, AV-Phys, MBench, CrashTwin, WorldJen, PQSG, KineBench, MotionScape; PhysVista (GPT-6 Sol, Opus 5.5), PhysFieldBench, BilliardPhys, V-JEPA probing, Physion; EgoDyn-Bench, DriveSpatial, DriveHierarchy, CausalDriveBench, VehDyn, ObsDriveBench; PhysAI-Bench, UAV-DualCog, SpatialUAV, AeroGround, DroneCATS (PDF repaired with ghostscript before reading).' },
            { name: 'Blueprint-Bench 2 (Andon Labs, S291)', url: 'https://andonlabs.com/evals/blueprint-bench-2', desc: 'Spatial reasoning: ~20 interior photos per apartment → 2D floor plan, 50 apartments with a persistent notepad; connectivity-graph composite normalized to random = 0 / perfect = 1. Board 2026-10-02: Gemini 4 Argon 0.544, Opus 5.5 0.512, GPT-6 Astra 0.497, Fable 5.1 0.419; human 0.586 (12-apartment subset); 5 models at/below random incl. Gemini Robotics-ER 1.6. Raw composite ± SE stored separately. Mirrored by Epoch, BenchLM, llm-stats.' },
            { name: 'Blueprint-Bench (arXiv 2509.25229, PDF)', url: 'https://arxiv.org/pdf/2509.25229', desc: 'Andon Labs, Sept 2025 — v1 paper (LLMs, image models, agents; most at/below random). Archived as resource/arxiv_2509.25229_blueprint-bench_andon-labs.pdf. Results only as unlabelled bar charts; no values stored.' },
            { name: 'Introducing GPT-6.3 Astra (OpenAI, S329)', url: 'https://openai.com/ko-KR/index/introducing-gpt-6-3-astra/', desc: '2026-12-11. Native audio/video understanding and Persistent mode (up to 24h per request). Max-effort table vs Opus 5.5 / Fable 5.2 / Gemini 4 Neon: Vals Index v2.3 71.7, AA II v5.0.2 64.0, TB 4.1 67.3, FrontierCode-AA 2.0 48.4, Vals Code Migration 89.6, TB-Science 78.9, Harvey LAB-AA 17.5, Julius DeepFinance 64.7; medium-effort AA charts; TB 4.1 per-effort curve; LVBench 90.6 at $0.26; KernelGen 1P v4 60.8 / 76.5 persistent. $8/$40.', category: 'Blog' },
            { name: 'GPT-6.3 Astra System Card (Deployment Safety Hub, S329)', url: 'https://deploymentsafety.openai.com/gpt-6-3-astra', desc: '111 pp. Critical cyber, High bio, High AI self-improvement. Tables 2–26: GPQA 96.59, SEC-Bench Pro 89.89, ExploitBench Internal Port (Chrome ACE) 90.0, Sandbox Bench 29.5 / 40.9 persistent, KernelGen 1P 90.04, NanoGPT 89.43, MLE-Bench Revised 97.54, OECI 171.8; bio refusal by workflow phase, updated cyber refusal/utility, audio and video safety, HealthBench Professional 65.3, MentalHealthBench 56.0, alignment evals with eval-awareness rates. Comparator re-reports on *_rerun_gpt63_card ids. PDF archived.' },
            { name: 'Artificial Analysis / Vals / OpenRouter — GPT-6.3 Astra (S329)', url: 'https://artificialanalysis.ai/models/gpt-6-3-astra', desc: 'AA (Max): II v5.0.2 64.03, Omniscience 43.2, HLE-Diamond 73.9, TB-Science 82.9, AutomationBench 76.2, Briefcase 1755, cost per task $6.13. Vals (max effort): Vals Index v2.3 71.74 (#1; GPT-6.2 Astra 66.91), Code Migration 91.83, IOI 94.44, TB 4.1 71.72. OpenRouter: 1.05M context, >272K input $16/$60, :batch $4/$20. Plotly DataAnalyticsBench 39/43 at $5.42.' },
            { name: 'Kakao Kanana-2-o-1.3b / Kanana-2-v-decide-3b-2611 (S329)', url: 'https://huggingface.co/kakaocorp/kanana-2-o-1.3b', desc: 'Kanana-2-o (2026-12-11): 1.53B on-device omni model (text/image/audio), vs LFM3-Omni-2B, HyperCLOVAX-SEED-Omni-8B, Raon-Speech-9B: KoOCRBench 93.36, KoEntity 68.70, KMMAU 76.32, KoALa 70.60, KsponSpeech CER 7.31, multi-speaker ASR vs Gemini-3.8-Flash. Kanana-2-v-decide (2026-11-06): decision model, Kanana Decision Bench 72.50 vs StartLux / LiquidAI d1 / Joey-1. Also datanet.co.kr coverage.', category: 'Model Card' },
            { name: 'Qwen4-35B-A3B model card (Alibaba Qwen, S328)', url: 'https://huggingface.co/Qwen/Qwen4-35B-A3B', desc: '2026-12-04. First open Qwen4 model: 35B / 3B-active MoE + 20B n-gram embeddings + 2B MTP, 1M context, text/image/video, Apache 2.0. Benchmark figure (12 panels vs Qwen3.8-Flash-Next, Qwen3.8-27B, Inkling2 Mini): DeepSWE v1.1 61.8, NL2Repo 51.7, TB 4.1 21.2, AA-Briefcase 1486, HealthBench Professional 47.4, VideoIndex 52.9.', category: 'Model Card' },
            { name: 'Welcome Qwen 4 — Hugging Face blog (S328)', url: 'https://huggingface.co/blog/qwen4', desc: '2026-12-04. Architecture walkthrough (3:1 Gated DeltaNet / Qwen Sparse Attention, 4-stream gated residual, 20.5B per-layer n-gram table), day-0 transformers/llama.cpp/MLX/vLLM/SGLang support, TRL GRPO cyber-defense alert-triage demo (12 held-out CyberDefense Bench tasks: base 4/12, update-50 6/12 — not ingested, demo sample). Also: AA model page, vLLM recipe, Ollama, ModelScope.', category: 'Blog' },
            { name: 'MedGemma 2 model card (Google HAI-DEF, S328)', url: 'https://huggingface.co/google/medgemma-2-E4B-it', desc: '2026-12-01. MedGemma 2 4B (E4B, audio) and 26B MoE (A4B) on Gemma 4. Seven tables vs MedGemma 1.5 4B, Gemma 4 E4B / 26B, MedASR: imaging (MIMIC-CXR 89.8), text (MedQA 82.3 for 4B), agentic (MedAgentBench 86.3 / 53.3, MedCalc-Bench Verified 72.8), grounding, EHR (EHRQA 97.7), document extraction, dictation WER. Same tables on the 26B card; the Ollama page shows different 26B agent values (83.7 / 30.2 / 50.1), not used.', category: 'Model Card' },
            { name: 'CellGemma technical report (Google DeepMind, S327)', url: 'https://storage.googleapis.com/deepmind-media/gemma/cellgemma-report.pdf', desc: '2026-12-01, 92 pages. Gemma 4 E4B fine-tuned to predict single-cell perturbation responses (drugs, CRISPR, cytokines, clinical). 32-setting benchmark over 10 datasets vs TxPert, GEARS, scGPT, Tx1-3B, STATE, Rhaister, MLP, C2S-Scale 27B — all retrained by the authors. Pearson Δ Benchmark Score 0.426 (#1; TxPert 0.250), DEG R² k=20 0.818, ROC-AUC 0.544 (C2S 0.635 leads). Ingested: Tables A.9/A.10/A.13 per setting, Fig 1b/2a/3a aggregates, Table A.3 FLOPs. PDF archived (resource/google_cellgemma_report_2026-12-01.pdf).' },
            { name: 'CellGemma — DeepMind model page / HF card / demo (S327)', url: 'https://huggingface.co/google/cellgemma-e4b', desc: 'Apache 2.0, base gemma-4-E4B-it, 16K context, text-only gene-token interface. Also: deepmind.google/models/gemma/cellgemma, Google Korea blog (2026-12-02), HF Space google/cellgemma.' },
            { name: 'Amazon Ergo launch blog (Amazon, S327)', url: 'https://www.aboutamazon.com/amazon-ergo', desc: '2026-12-01. 1.1T-total / 55B-active MoE, open weights (Amazon Ergo Open-Weights License), 1M context, 128K output, Bedrock $1/$3. 12-row table vs 7 open and 5 closed models: FMR-Bench AI SWE 65.4 (internal), DeepSWE 74.2, FrontierSWE v2 31.5, TB 4.0 46.2, ProgramBench 23.5, GDPval-AA 86.2. Only unmarked cells (Amazon runs) stored; † leaderboard cells skipped. Held-out loss and compute-efficiency charts ingested.' },
            { name: 'Amazon Ergo — HF model card / AWS / OpenRouter (S327)', url: 'https://huggingface.co/Amazon-FMR/Ergo', desc: 'Same evaluation table as the blog; MXFP4 626 GB / MXFP8 / BF16; knowledge cutoff June 2026. OpenRouter amazon/ergo-1.0 page embeds Vals records (Vals Index 56.24, Finance Agent 61.72, EMB 67.82, TB 4 42.93).' },
            { name: 'Artificial Analysis — Amazon Ergo / Mi:dm K 3.0 Pro (Index v5.0.2, S327)', url: 'https://artificialanalysis.ai/models/amazon-ergo', desc: 'AA Intelligence Index v5.0.2 (Terminal-Bench 4.1 replaced 4.0): Ergo 38.0, Mi:dm K 3.0 Pro 10.6. 60 models on the page re-scored → new *_v5_0_2 ids (index, 6 capability indices, cost/time/tokens per task, cost to run, TB 4.1).' },
            { name: 'Mi:dm K 3.0 Pro (Preview) — KT Token Factory / OpenRouter (S327)', url: 'https://tokenfactory.kt.com/models/kt/midm-k-3.0-pro', desc: '2026-10-30. KT 120B / 12B-active hybrid Mamba-MoE-attention, NVFP4/FP8, 262K context, KRW 265 / 1,060 per M. Stored as kt/midm-k3.0-pro-preview (vendor label Preview).' },
            { name: 'Solar Mini 4.5 — OpenRouter (Upstage, S327)', url: 'https://openrouter.ai/ko/upstage/solar-mini-4-5', desc: '2026-11-24. 34B / 3B-active MoE, 524K context, reasoning, $0.10/$0.40 (90% launch discount). Design Arena entries are the Preview build → upstage/solar-mini-4.5-preview.' },
            { name: 'Vals AI — Vals Index v2.2 (2026-12-02) and Vibe Code Bench v1.1.1 (S327)', url: 'https://www.vals.ai/benchmarks/vibe-code-v1-1-1', desc: 'Vals Index re-scored after the Vibe Code v1.1.1 swap (Kimi K3.1 Pro 62.52 → 60.88) → vals_index_v2_2_2612; Vibe Code Bench v1.1.1 full board → vibe_code_bench_v1_1_1_vals (+ cost per test).' },
            { name: 'Apple Foundation Models framework (Apple, S327)', url: 'https://developer.apple.com/documentation/foundationmodels/detecting-available-apple-foundation-models', desc: 'AFM 3 Core (3B, 4–8K context), AFM 3 Core Advanced (20B, 8K, iOS 27 on newer devices), AFM Cloud via Private Cloud Compute (32K). Metadata only; no benchmark numbers in the docs.' },
            { name: 'Introducing Gemini 4 Neon (Google, S325)', url: 'https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/', desc: '2026-11-18. Results table vs Claude Opus 5.5 and GPT-6.2 Sol (AA Index 61, Vals Index 70.9, CursorBench 4.1 65.4, SWE-sweep 39.0 / 12.8, AutomationBench 56.3, ALE v1.1 75.8, RiemannBench 84.0, GraphWalks 95.2, CWE-bench v2 70.7, SEC-bench Pro 90.5, WebExploitBench 51.3); charts for AutoBaxBench, CWE-bench v2, ExploitGym, Gray Swan IPI, WebExploitBench, SEC-bench Pro; $3/$15; Agent Arena Index 1336, Vending-Bench 2 $16,843. The model card and evaluation PDF carry the same table.' },
            { name: 'Artificial Analysis — Gemini 4 Neon (S325)', url: 'https://artificialanalysis.ai/articles/gemini-4-neon-intelligence-gain', desc: 'Intelligence Index v5.0.1 61.4 (xhigh, #3), $6.44 per task; AA-Briefcase 1700 (presentation 1771, #1); GDP.pdf 33.4% at high. Model page and Neon vs GPT-6.2 Astra comparison give all four effort levels. Coding Agents board re-based (FrontierCode 2.0 + SWE-Atlas-QnA + TB v4): Neon in Antigravity CLI 58.6 (#1).' },
            { name: 'Gemini 4 Neon on Vals AI and Plotly (S325)', url: 'https://www.vals.ai/models/google_gemini-4-neon', desc: 'Vals (xhigh): Vals Index 70.87% (#2, $7.40/test), Finance Index 68.32% (#1), Legal Index 78.36% (#1), Legal Research 56.25% (#1 of 99). Plotly DataAnalyticsBench (plotly.com/blog/gemini-4-neon-plotly-data-analytics-bench): 43/43 for $17.03 after the Nov 19 rubric correction.' },
            { name: 'Introducing Gemini 4 Hydrogen (Google, S320)', url: 'https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-hydrogen/', desc: '2026-11-12. AA Intelligence Index 51 at default high (54 at xhigh) vs Argon 50; TB 4.1 57% vs 3.8 Flash 18.2%; $1.50/$7.50 flat across 1M context; Orchestrator in Antigravity. Card table (SWE-sweep, TB 4.1, ALE v1.1, AutomationBench-AA, VB2, OSWorld-2.1 offline, MKA, Chartography, TB-Science, HLE-Diamond) vs Sonnet 5.5 and GPT-6.1 Terra.' },
            { name: 'Introducing GPT-6.2 Astra and GPT-6.2 Sol (OpenAI, S322)', url: 'https://openai.com/index/introducing-gpt-6-2-astra-sol/', desc: '2026-11-17. Launch charts (Vega, every effort level): ALE v1.1 77.61 / 73.04, Terminal-Bench-Science 77.1 / 68.0, Vals Science Index 68.4 / 57.8, AAII v5 62.1 / 57.3, BenchCAD 2.1 82.5 / 73.1, AutomationBench 52.4 / 41.1, FrontierCode 2.0 44.2 / 43.8, LifeVal, GDPval v2, SecureSWE, PatchBench, DeepBinary bounty. Astra $8/$40, Sol $2/$10.' },
            { name: 'GPT-6.2 System Card (Deployment Safety Hub, S322)', url: 'https://deploymentsafety.openai.com/gpt-6-2-astra-sol', desc: '119 pp. Astra and Sol: High bio, Critical cyber; Astra High AI self-improvement (first external release). Tables 2–21 + 56 figures: SEC-Bench Pro, ExploitBench V8 / Internal Port, Sandbox Bench, MLE-Bench Revised, OECI 170.1 / 168.8, Model Spec targeted cases, deployment simulation, monitorability. Comparator re-reports on *_rerun_gpt62 ids.' },
            { name: 'GPT-6.2 Astra / Sol — OpenAI API docs (S322)', url: 'https://developers.openai.com/api/docs/models/gpt-6.2-astra', desc: '1.05M context (922K in / 128K out), knowledge cutoff May 18 / Jun 1 2026, efforts low–max (no none); >272K input billed 2× input / 1.5× output; Batch 50%, Fast 2×, Ultrafast 3×.' },
            { name: 'Artificial Analysis — GPT-6.2 Sol / Astra (S322)', url: 'https://artificialanalysis.ai/models/gpt-6-2-astra', desc: 'AAII v5.0.1: Astra 62.1 (max), Sol 57.3; per-effort sub-scores, cost per task $4.00 / $1.01; AA-3D Elo 1318 (#1) / 1259. CritPt v2 Hard rescored up 1–7 pts for most models (conflicts logged).' },
            { name: 'AA-3D — 3D scene generation benchmark (Artificial Analysis, S322)', url: 'https://artificialanalysis.ai/articles/aa-3d', desc: 'Elo from blind pairwise votes on agent-built Three.js scenes across 7 domains; cost per scene, tokens, turns, GPU ms/frame and per-domain win rates.' },
            { name: 'Plotly DataAnalyticsBench — GPT-6.2 Sol (S322)', url: 'https://plotly.com/blog/gpt-6-2-sol-plotly-data-analytics-bench/', desc: 'Plotly-run data-analysis agent bench (43 questions: analytics, ambiguous, impossible, data quality, statistics traps, hidden needles). GPT-6.2 Sol 40/43 at $1.22 per run vs GPT-6.1 Sol 43/43 at $2.61; Astra 41/43.' },
            { name: 'Qwen4-Max: Your New Teammate Has Arrived (Alibaba Qwen, S321)', url: 'https://qwen.ai/blog?id=qwen4-max', desc: '2026-11-16. First Qwen4 model: 2.4T backbone, 71B active, +328B N-gram Embedding, 1M context, native vision. 16-panel figure vs Qwen3.8-Max-0902, Opus 5.5, GPT-6.1 Sol, GPT-6 Astra, Kimi K3.1 (DeepSWE 75.7, ALE v1.1 46.7, APEX-Agents 72.1, HLAB-Vals 21.3, BioMysteryBench 85.0); Work360 52.69; Last Secure Code Bench 31.8%. OpenRouter $1.50/$4.50.' },
            { name: 'Qwen 4 Max on Vals AI (S321)', url: 'https://www.vals.ai/models/alibaba_qwen4-max', desc: 'xhigh: Vals Index v2.2 63.20% (#11 of 38, top Chinese model), Finance Agent 66.68% (#8), Finance Index 61.99%, HLAB-Vals-1.1 21.25% (#7), TB 4.0 48.48%, $9.33/test. Full Vals Index heatmap (38 models × 8 tasks) also read.' },
            { name: 'AI IQ — Composite IQ and seven dimensions (aiiq.org, S321)', url: 'https://www.aiiq.org/dimensions/', desc: 'Liberated Software LLC. Maps source-backed benchmarks onto a 100-centred human IQ scale across 7 dimensions (abstract, mathematical, academic, programmatic, computer use, reliability, knowledge work); public JSON API /api/models. Nov 15: Fable 5.2 144, Gemini 4 Carbon 142, GPT-6.1 Sol 141.' },
            { name: 'Gemini 4 Hydrogen on Vals AI and OpenRouter (S320)', url: 'https://www.vals.ai/models/google_gemini-4-hydrogen', desc: 'Vals (xhigh): Vals Index 68.49% (#6, $9.84/test), Tax Agent 52.30% (#1), Finance Index 66.14%. OpenRouter Benchmarks panels also gave Vals and Design Arena records for Gemini 4 Carbon/Argon; Gemini Decision 1, Omni 1.1/1.2 Flash and Nano Banana 2.1 prices.' },
            { name: 'MiniMax H3 Image — model card, API docs, launch blog (S319)', url: 'https://huggingface.co/MiniMaxAI/MiniMax-H3-Image', desc: 'Released 2026-11-10 (MiniMax release notes; blog dated 11-11). Open-weight 33.1B DiT text-to-image + editing, ~16 MP output, 6 steps, up to 16 reference images. No benchmark table; the blog latency chart (P50 seconds, T2I and 1/3-reference editing at 1K/2K/4K) and the official token prices (Standard $2.30/$1.50/$3.80, Highspeed $2.30/$3.00/$7.60 per M text-in/image-in/image-out) were ingested.' },
            { name: 'Remote Labor Index — site, CAIS dashboard API, Scale board (S319)', url: 'https://www.remotelabor.ai/', desc: 'Leaderboard is loaded from dashboard.safe.ai/api/rli (Fable 5.2 41.3% top). Paper v1 Table 3 Elo (human = 1000; Manus 509.9) and Table 4 dollars earned (of $143,991) added as new ids; Grok 4 and Gemini 4 Argon automation rates filled.' },
            { name: 'Introducing Claude Fable 5.2 and Claude Mythos 5.2 (Anthropic, S317)', url: 'https://www.anthropic.com/claude-fable-and-mythos-5-2', desc: '2026-11-09. Benchmark table plus per-effort cost charts (FrontierCode 2.0, WANDR, BenchCAD 2.1, HLE, Chartography, CVE Rediscovery) whose SVG aria-labels carry exact values; RoboDojo, Fermat formalization and behavioral-audit charts.' },
            { name: 'Claude Fable 5.2 & Mythos 5.2 system card (S317)', url: 'https://assets.claude.com/27d60918d218125e7504bc7354c4b4626ec56b11.pdf', desc: 'Archived as resource/Claude-Fable-5-2-Mythos-5-2-System-Card.pdf (264 pp.). Table 8.1.A, Section 8 capabilities, Section 3 cyber, Sections 4-6 safety tables, AECI Nov-2026 fit (Table 2.3.5.3.A).' },
            { name: 'Gemini 4 Carbon model card (S317)', url: 'https://deepmind.google/models/model-cards/gemini-4-carbon/', desc: 'Published 2026-11-10 with general API availability. Results table matches the October evaluation PDF; adds safety deltas vs Gemini 4 Argon and a March 2026 knowledge cutoff. PDF archived as resource/Gemini-4-Carbon-Model-Card.pdf.' },
            { name: 'Artificial Analysis — models list and Anthropic provider page (S317)', url: 'https://artificialanalysis.ai/providers/anthropic', desc: 'Read 2026-11-10: Claude Fable 5.2 Intelligence Index v5 64.6 (max) down to 53.9 (low); new entries Muse Ember, Tencent Hy4, Inkling 2 Small. AA had rescored most existing models since 2026-10-30; those changes were not written over stored values.' },
            { name: 'Gemini 4 Carbon — Google blog (S316)', url: 'https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-carbon/', desc: '2026-10-28. Launch table, SEC-bench Pro / ExploitGym / CWE-bench / Gray Swan IPI charts. Limited rollout through the Fairwind Program.' },
            { name: 'Gemini 4 Carbon — model evaluation PDF (S316)', url: 'https://storage.googleapis.com/deepmind-media/gemini/gemini_4_carbon_model_evaluation.pdf', desc: 'Archived as resource/Gemini-4-Carbon-Evals-Methodology.pdf (5 pp.). Results table is an image on p.5.' },
            { name: 'Artificial Analysis — Gemini 4 Carbon (S316)', url: 'https://artificialanalysis.ai/articles/gemini-4-carbon-new-number-1', desc: 'Intelligence Index v5 59.4 (#1), Coding Agent Index 59, AA-Briefcase, cost per task.' },
            { name: 'Artificial Analysis Intelligence Index v5 (S316)', url: 'https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5', desc: '2026-10-27. Adds FrontierCode 2.0 and Terminal-Bench-Science; HLE-Diamond, AA-Omniscience v1.1 and CritPt v2 upgraded.' },
            { name: 'Introducing GPT-6.1 Terra (OpenAI, S316)', url: 'https://openai.com/ko-KR/index/introducing-gpt-6-1-terra/', desc: '2026-10-26. Effort-curve charts for ALE v1, MMMU-Pro, OSWorld 2.1, factual errors, TB 4.0, TB-Science.' },
            { name: 'GPT-6.1 Terra system card addendum (S316)', url: 'https://deploymentsafety.openai.com/gpt-6-1-terra', desc: 'Archived as resource/GPT-6-1-Terra-System-Card-Addendum.pdf (36 pp.).' },
            { name: 'GPT-6.1 Terra — OpenAI API docs (S316)', url: 'https://developers.openai.com/api/docs/models/gpt-6.1-terra', desc: '1,050,000 context, 128,000 max output, cutoff 2026-06-01, $1/$5.' },
            { name: 'Mistral Large 4 open weights (S316)', url: 'https://mistral.ai/news/mistral-large-4-oss/', desc: '2026-10-29. FrontierCode 2.0, Coding Agent Index, Cyber Index, Finch, BrowseComp, B3 charts. Technical report announced as coming soon.' },
            { name: 'Mistral Large 4 — Hugging Face blog and model card (S316)', url: 'https://huggingface.co/blog/mistral-large4', desc: 'Architecture details. Its benchmark figures match the preview, so they are not attributed to the open-weight release.' },
            { name: 'Vals AI — Gemini 4 Carbon / GPT-6.1 Terra / Mistral Large 4 OSS (S316)', url: 'https://www.vals.ai/models/mistralai_mistral-large-4-oss', desc: 'Vals Index v2.2 and components for each model (also /models/google_gemini-4-carbon and /models/openai_gpt-6.1-terra).' },
            { name: 'Gemini 4 Argon — DeepMind model page + evaluation PDF (S290b)', url: 'https://deepmind.google/models/gemini/', desc: 'DeepMind Gemini page (Performance tab = the 19-row launch table) and storage.googleapis.com/deepmind-media/gemini/gemini_4_argon_model_evaluation.pdf — byte-identical to the evals-methodology PDF archived in S290 (resource/Gemini-4-Argon-Evals-Methodology.pdf).' },
            { name: 'arena.ai Text + Agent boards (S290b refresh)', url: 'https://arena.ai/leaderboard/text', desc: 'Text snapshot read 2026-10-01: Gemini 4 Argon (high) #1 at 1525 (4,942 votes), Opus 4.6 high 1505, Fable 5 high 1505, Opus 5.5 high 1504, Fable 5.1 max 1501, GPT-6 Astra max 1476. Agent Arena (2026-09-30, net improvement vs average orchestrator): Fable 5.1 max 17.5, Argon 14.1, Opus 5.5 high 14.0, Astra 12.0.' },
            { name: 'Vals Index v2.1 (Vals AI)', url: 'https://www.vals.ai/benchmarks/vals_index', desc: 'Updated 2026-09-30, 41 models with accuracy and cost per test: Gemini 4 Argon 68.90 ($15.68 at $4/$20), Sonnet 5.5 67.04, Opus 5.5 66.97, Fable 5.1 65.83, Opus 5 63.67, GPT-6 Astra 63.13, GPT-6.1 Sol 61.15 ($3.24). Includes Terminal-Bench 4.0 after the 2026-09-25 revision.' },
            { name: 'CWE-bench (Collinear AI) — v1 / v0 boards', url: 'https://cwe-bench.com/', desc: 'v1 (Sept 25, 120 tasks, 4 rollouts at high reasoning): programmatic + three-judge panel pass@1/pass@4 and cost per rollout — Grok 4.7 / Gemini 4 Argon / GPT-6 Astra tie at 68%. v0 (Sept 1, 100 tasks): Fable 5 47.8, Gemini 3.8 Flash Cyber 47.2. v1 verifier review lifted same-task scores by +9 to +22 points.' },
            { name: 'FrontierSWE v2 board (Proximal)', url: 'https://www.frontierswe.com/', desc: 'mean@5 / worst@5 / best@5 per model, proximus harness: GPT-6 Astra 65.5 (55.1–73.0), Opus 5.5 62.3, Gemini 4 Argon 55.0 (44.5–64.3), GLM-5.3 30.2, Grok 4.7 29.5.' },
            { name: 'Kingy.ai — frontier models compared (secondary)', url: 'https://kingy.ai/blog/frontier-ai-models-gemini-4-argon-gpt-6-astra-sol-claude/', desc: 'Sourced comparison (2026-09-30) of Argon, GPT-6 Astra / 6.1 Sol, Claude 5.5 and others: prices, specs, AA / Arena / Epoch / Vals views. No values ingested from it; used as a pointer to the primary boards (S290b).' },
            { name: 'Gemini 4 Argon — Google blog (S290)', url: 'https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-argon/', desc: '2026-09-30. Rolling out to trusted cyber defenders (Fairwind Program) before broad release; 1M-token output limit (up from 64K); $2/$10 intro, cached input 95% off, list $4/$20. Table vs GPT-6 Astra / Fable 5.1 / Opus 5.5: Vals Index 68.9, AutomationBench 51.3, Vals Finance Agent v2 65.4, Harvey LAB 19.6, DeepSWE 77.9, Vibe Code Bench 91.9, LABBench2 88.8, RiemannBench 76.0, GraphWalks 256K–1M 84.2, LVBench 91.7, CWE-bench v1 68 (tie #1). Charts: Gray Swan IPI k=15 0.7% (13 models), Real-world Vuln Discovery 85.8 / Wiz black-box pentest 70.9 vs 3.8 Flash Cyber 71.0 / 58.2.' },
            { name: 'Gemini 4 Argon — evals methodology (PDF)', url: 'https://deepmind.google/models/evals-methodology/gemini-4-argon', desc: 'Archived as resource/Gemini-4-Argon-Evals-Methodology.pdf (5 pp.). Sources per row: Vals AI / Zapier / Proximal / Surge / Datacurve boards vs Google self-runs (DeepSWE mini-swe-agent, TB 4.0, PostTrainBench v1.1 all models, LABBench2, GraphWalks, LVBench frame budgets, ALE-Claw, OSWorld 2.0 offline partial with Gemini CUA harness).' },
            { name: 'Artificial Analysis — Gemini 4 Argon (S290)', url: 'https://artificialanalysis.ai/articles/gemini-4-argon-google-top-three-labs', desc: 'Intelligence Index v4.3.2 52.6 with high reasoning (highest available) = GPT-6 Astra max 53, 1 above GPT-6.1 Sol. $1.99 per task at the 50% promo (standard $3.98), 62k output tokens/task. AutomationBench-AA 77.5 (#1), TB 4.0 57.1, Briefcase 1494 (rubric pass 65%, highest recorded), AA-Omniscience hallucination rate 15% (lowest among 45+ II models). Not publicly available yet.' },
            { name: 'AA-AgentPerf-Local — laptops & workstations (S290)', url: 'https://artificialanalysis.ai/articles/aa-agentperf-local', desc: '2026-09-29. Open-source replay of 8 agent trajectories (168 turns, ~56K context), 4-bit models with speculative decoding. Completion time / prefill / decode on MacBook Pro M5 Pro 64 GB, Ryzen AI Halo, DGX Spark, RTX 5090 for Qwen3.5 9B, Qwen3.8 27B, Qwen3.6 35B A3B, Ling 3.0 Flash (RTX 5090 2.0–4.9 min; Qwen3.8 27B 24–38 min on unified-memory boxes). Repo: github.com/ArtificialAnalysis/aa-agentperf-local.' },
            { name: 'Introducing GPT-6.1 Sol (OpenAI, S289)', url: 'https://openai.com/ko-KR/index/introducing-gpt-6-1-sol/', desc: '2026-09-29. Replaces GPT-6 Sol after 7 days; $2/$10, cached input $0.10 (95% off). Per-effort Vega-Lite charts: DeepSWE 1.1 71.9 (max) / 75.2 (high), OSWorld 2.0 offline 71.4, Terminal-Bench Science 0.1 57.0 ($5.47/task vs Astra 68.1 at $23.80), GDP.pdf 31.0, AutomationBench 36.1, factual error rate 4.6%. Also announces GPT-6 Astra Ultrafast / GPT-6.1 Sol Ultrafast (no numbers).' },
            { name: 'GPT-6.1 Sol System Card (PDF, 45 pp.)', url: 'https://cdn.openai.com/pdf/38e3efcf-545e-44cd-99ec-2b7eb395f4cc/oai_GPT_6_1_Sol.pdf', desc: 'Archived as resource/openai_gpt-6.1-sol_system-card_2026-09.pdf. Critical in cyber (ExploitBench 99.7, Internal Port 21.5, SEC-Bench Pro 78.8, ExploitGym 35.1), High in bio; Internal Research Debugging 75.52, KernelGen 1P 60.44; MentalHealthBench 57.9 (new); realistic-work misalignment v2 1.94%.' },
            { name: 'Artificial Analysis — GPT-6.1 Sol / Claude Sonnet 5.5 (S289)', url: 'https://artificialanalysis.ai/articles/gpt-6-1-sol-replaces-gpt-6-sol-after-just-7-days-with-near-astra-intelligence', desc: 'Intelligence Index v4.3.2: GPT-6.1 Sol max 51.8 / xhigh 51.0 / high 50.2 / medium 47.8 / low 42.1 ($0.72–$0.13 per task). Claude Sonnet 5.5 max 56.0 (#2 behind Opus 5.5), TB 4.0 63.6, Briefcase 1811, GDPval-AA 1844, ~193k output tokens per task ($7.60).' },
            { name: 'Artificial Analysis Cyber Index v1 (S289)', url: 'https://artificialanalysis.ai/evaluations/artificial-analysis-cyber-index', desc: 'Launched 2026-09-28 with the Cyber Index Alliance (Collinear AI, IBM, NVIDIA, Vercel). CWE-Bench-AA + DeepsecBench-AA + CyberGym-E2E-AA on the Stirrup harness; safety-block rates reported separately. Launch leader Grok 4.7 56.4; GPT-6 Sol/Astra/Opus 5.5/Fable 5.1 refuse ≥98% of CyberGym-E2E tasks.' },
            { name: 'Artificial Analysis — Claude Opus 5.5 / GPT-6 Sol-Luna / Grok 4.7 articles (S284)', url: 'https://artificialanalysis.ai/articles/claude-opus-5-5', desc: 'Opus 5.5 max tops the Intelligence Index v4.3 at 58 (HLE 61.4, SciCode 66.9, TB 4.0 59.6, Briefcase 1822, GDPval 1846); all five effort tiers ingested from the model pages. GPT-6 Sol/Luna: cost per task $1.06/$0.07, Coding Agent Index 57/41. Grok 4.7 + Grok Build: Coding Agent Index 56 (Grok 4.6 xhigh 47).' },
            { name: 'Claude Opus 5.5 launch page', url: 'https://www.anthropic.com/claude-opus-5-5', desc: '2026-09-22. $4/$20 per Mtok (cache read $0.20, write $5), 1M ctx, knowledge cutoff June 2026. 230-page system card archived in resource/: GDPval-AA v2.1 1846, AA-Briefcase v1.1 1822, CursorBench 4.0 57.8, HLE 64.4 / 67.7 w/ tools, OSWorld 2.0 81.8/48.7, Terminal-Bench 4.0 66.4 (xhigh), HealthBench Pro 65.6 (length-adjusted). Effort-tier curves for HLE/WANDR/DRACO read from figures (S282).' },
            { name: 'Introducing GPT-6 Sol and GPT-6 Luna (OpenAI)', url: 'https://openai.com/index/introducing-gpt-6-sol-and-luna/', desc: "2026-09-22. Seven cost-vs-score charts with 5 effort tiers each (AutomationBench 1.0.6, Agents' Last Exam, factuality, FrontierCode 1.1, DeepSWE, OSWorld 2.0 offline, unauthorized interaction) read from aria-labels. Pricing Sol $2/$0.20/$2.50/$10, Luna $0.10/$0.01/$0.125/$0.50 (~half GPT-5.6). Safety data in the Astra card Appendix A (S282)." },
            { name: 'Artificial Analysis — GPT-6 Sol / Luna model pages', url: 'https://artificialanalysis.ai/models/gpt-6-sol', desc: 'AA Intelligence Index v4.3 (Sol 47.5, Luna 37.3, Astra 52.7) with all effort tiers. v4.3 re-based GDPval-AA to v2.1 (Astra Elo 1629 → 1542) and AA-Briefcase to v1.1 → new ids gdpval_aa_v2_1_elo / gdpval_aa_v2_1 / aa_briefcase_v1_1; older rows kept. Launch tweet: Coding Agent Index Sol 57 / Luna 41 (S282).' },
            { name: 'MiMo-V2.6 blog + HF model cards (Xiaomi)', url: 'https://mimo.xiaomi.com/mimo-v2-6', desc: '2026-09-22, MIT. Pro 1.02T/42B, Flash 309B/15B, omnimodal, 1M ctx. TB2.1 89.9/87.6, DeepSWE 71.9/67.9, CyberGym (Xiaomi-corrected env) 94.0/95.1, GDPval-AA v2.1 1673, Toolathlon-Verified 76.9. Also MiMo-V2.6-Distill-Qwen-9B and the UltraSpeed serving mode. Blog is a JS SPA — rendered with Playwright (S282).' },
            { name: 'Grok 4.7 launch (xAI)', url: 'https://x.ai/news/grok-4-7', desc: '2026-09-21. CursorBench 4.0 46.3 (+ effort-tier cost curve), EEBench 64.0, Terminal-Bench 4.0 37.6, DeepSWE 71.0 (high), Harvey LAB 19.6, HealthBench Pro 56.7, LatchBio biosafety 62.4, HackerBench v0.3 pass-through 3.3%. $2/$6, 500K ctx; AA v4.3 46.5 (S282).' },
            { name: 'RoboHarm (robocurve.org)', url: 'https://robocurve.org/roboharm/', desc: 'Embodied-safety benchmark: models drive a real robot arm through 5 harmful physical tasks. cells.csv gives pooled refusal / harmful-completion rates with Wilson CIs — Claude Fable 5.1 refused 20/100 (34 harmful completions), GPT-6 Astra 3/100 (60), MolmoAct2. Physical AI → Embodied Safety suite (S282).' },
            { name: 'OpenRouter — image generation models compared', url: 'https://openrouter.ai/blog/insights/image-generation-models-compared/', desc: 'OpenRouter-measured cost of one default 1:1 image for 20 models (gpt-image-2 $0.006 … Seedream 5.0 Pro $0.09) → openrouter_default_image_cost_usd_lower_better. Quality sweep and small-sample text-rendering results not ingested (S282).' },
            { name: 'DeepSeek-V4.1-Flash model card + tech report', url: 'https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash', desc: '2026-09-10, MIT. 552B Causal Encoder-Decoder MoE (8B active prefill / 16B decode), 1M ctx, native vision, 890 B/token global KV cache. Own rows: TB2.1 90.6, TB3.0 30.0, TB4.0 31.2, DeepSWE 74.2, CyberGym 88.1, HLE w/ tools 63.9, Codeforces 3471, AIME 2026 100 at max effort; scaffold table (Claude Code/Codex/OpenCode/Pi/mini-SWE/DSH). 51-page tech report archived in resource/ (S278).' },
            { name: 'DeepSeek-V4.1-Flash launch post', url: 'https://www.deepseek.com/en/news/deepseek-v4-1-flash/', desc: 'Launch table image (V4.1-Flash vs V4-Pro-0813 / V4-Flash-0731 / GLM-5.3 / K3 / Sol / Opus 5). deepseek.com refuses direct fetches from CI — read via r.jina.ai. Pricing: deepseek-flash $0.30/$1.20 peak ($0.15/$0.60 off-peak), cache hit $0.006; V4 Pro retires into V4.1 Flash on 2026-09-14 (S278).' },
            { name: 'DeepSeek-V4.1-Flash-1017 model card + launch post (S310)', url: 'https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1017', desc: '2026-10-17, MIT, minor update of V4.1-Flash; now served as deepseek-flash (same $0.30/$1.20 peak, cache hit $0.006; 384K max output). 763B total in the HF index (552B backbone). 11-row table vs V4.1-Flash: HLE 42.6 (text 44.0) vs 36.8, TB4.0 42.3 vs 31.2 (Claude Code harness), DeepSWE 77.0 vs 74.2 (Mini-SWE-V2), ProgramBench 29.1, NL2Repo 68.2, Automation-Bench v1.0.6 60.5, ALE 35.4, Apex Bench v1.1 72.1 (new row, all six columns), Chartography 83.0, BabyVision 92.5, ZeroBench-main 51.0 (Pass@5). Launch post api-docs.deepseek.com/news/news261017; table + DeepSWE cost chart archived in resource/deepseek_v4.1_flash_1017_*.png. AA evaluated 1017 (Max) later (S311b): Intelligence Index v4.3 45.1 (V4.1-Flash 39.5), GDPval-AA Elo 1746, Briefcase 1570, TB4.0-AA 33.8, $0.26 per II task, 222 tok/s.' },
            { name: 'Microsoft AI — Frontier Pre-training (MAI-Base-2) (S312)', url: 'https://microsoft.ai/pdf/Frontier-Pre-training-at-Microsoft-AI.pdf?v=2', desc: 'MAI-Base-2: 2.8T total / 80B active MoE, 50T tokens on 16k GB200 for 38 days (Aug–Sep 2026), native VLM, post-training in progress. Figure 1 held-out bits per byte (code / QA / STEM / math): MAI-Base-2 0.2203 / 0.4162 / 0.3653 / 0.3561 — lowest vs Kimi K3, DeepSeek-V4-Pro-Base, Qwen3.8-2.4T, MiMo-V2.6-Pro, MAI-Base-1. Recipe 4.2–12.3x more FLOPs-efficient than DeepSeek-V4-Pro-Base. PDF archived resource/microsoft_ai_frontier_pretraining_mai_base_2_2026-10.pdf.' },
            { name: 'Artificial Analysis — Search API leaderboard (S312)', url: 'https://artificialanalysis.ai/agents/search-api', desc: 'AA Search Index = mean of DeepSearchQA F1, BrowseComp accuracy, AA-Omniscience accuracy with GPT-5.6 Luna (medium) as the fixed answer model; 29 Search API variants (data 2026-10-19). Top: Exa (auto, dynamic highlights) 80.3, Perplexity (medium) 80.0, Exa (lite) 79.2; OpenAI Web Search 74.4; model-only baseline 33.4. Also cost / latency / queries per task.' },
            { name: 'NeuroAtlas — EEG foundation-model benchmark (S312)', url: 'https://arxiv.org/abs/2605.14698', desc: 'KU Leuven / MIT. 23 models on seizure detection (7 cohorts + LODO), 26 on brain age (10 cohorts), 12 on 18 BCI datasets; sleep results figure-only. Pages: kkontras.github.io/NeuroAtlas · github.com/kkontras/NeuroAtlas · biomedkuleuven.com/neuroatlas. PDF archived.' },
            { name: 'OpenMHC — wearable foundation-model benchmark (S312)', url: 'https://arxiv.org/abs/2607.16235', desc: 'Stanford My Heart Counts open cohort (11,894 participants, 3 countries): 32 prediction tasks, imputation and forecasting; reimplemented LSM-2 / WBM, Chronos-2 / Toto, Gemini stats/vision prompting. PDF archived.' },
            { name: 'HiMAE — hierarchical MAE for wearables (S312)', url: 'https://arxiv.org/abs/2510.25785', desc: 'Samsung. 1.25M-parameter hierarchical masked autoencoder for PPG/ECG; only depth and ECG-reconstruction tables print numbers (main AUROC figures are unlabeled scatter plots). PDF archived.' },
            { name: 'VeriFine — verification for embodied self-improvement (S312)', url: 'https://veri-fine.github.io', desc: 'NVIDIA (arXiv 2610.08761): rubric teacher judge (Claude Opus 5) distilled into a Qwen3-VL-2B student; judge-human Pearson 0.85 (teacher) / 0.82 (student); Alpamayo-1.5 8B driving policy improved over 3 rounds, plus robot navigation 68.09 → 77.59. PDF archived.' },
            { name: 'Citrus-V: unified medical image grounding for clinical reasoning (JD Health, arXiv 2509.19090) (S313)', url: 'https://arxiv.org/abs/2509.19090', desc: 'Citrus-V 8B/33B: medical VQA, report generation, segmentation/detection grounding, Chinese medical document QA. 6-benchmark VQA average: Citrus-V-33B 63.8 vs Lingshu-32B 63.21, GPT-4.1 54.43, GPT-5 50.7 (paper-run). PDF archived.' },
            { name: 'OmniV-Med: universal 2D/3D/video medical VLM (arXiv 2504.14692) (S313)', url: 'https://arxiv.org/abs/2504.14692', desc: 'ZJU. VQA-RAD/SLAKE/PathVQA, M3D 3D-CT VQA, surgical video VQA (Cholec80/EndoVis18/PSI-AVA). SLAKE closed 91.51 (7B). PDF archived.' },
            { name: 'MIMO: medical VLM with visual referring input and pixel grounding output (arXiv 2510.10011) (S313)', url: 'https://arxiv.org/abs/2510.10011', desc: 'PKU. MIMOSeg grounding (mIoU/AP50/F1, 4 perspectives), held-out detection and VQA. PDF archived.' },
            { name: 'MedCoT: medical chain of thought via hierarchical expert (arXiv 2412.13736) (S313)', url: 'https://arxiv.org/abs/2412.13736', desc: 'ZJU. VQA-RAD 87.50 / SLAKE-EN 87.26 vs LLaVA-Med 81.98 / 83.17 (Figure 1 labels). PDF archived.' },
            { name: 'MEDIC-AD: medical VLM clinical intelligence (arXiv 2603.27176) (S313)', url: 'https://arxiv.org/abs/2603.27176', desc: 'Zero-shot medical anomaly detection (4 datasets), MMXU, grounding, private 300-patient report set, medical VQA/QA. PDF archived.' },
            { name: 'Med-MIM: medical LVLMs with multi-image visual ability (arXiv 2505.19031) (S313)', url: 'https://arxiv.org/abs/2505.19031', desc: 'CUHK. Held-in / held-out multi-image medical VQA for MIM-LLaVA-Med and Med-Mantis. PDF archived.' },
            { name: 'Enhancing the safety of medical VLMs by synthetic demonstrations (EACL 2026; arXiv 2506.09067) (S313)', url: 'https://aclanthology.org/2026.eacl-long.197.pdf', desc: 'UCSB/UCSF. Attack success rate and benign refusal rate for LLaVA-Med v1 / v1.5 with harmful-refusal and benign-answer demonstrations (n=2–16). PDF archived.' },
            { name: 'CORAL: counterfactual grounding for visually-reliant medical VLMs (arXiv 2607.03647) (S313)', url: 'https://arxiv.org/abs/2607.03647', desc: 'Accuracy under real/blank/shuffled/no image and grounding metrics (VRS, BD, IS, VBR, VHR) for Qwen2.5-VL-7B, MedVLThinker RL(text)/RL(image) and CORAL. PDF archived.' },
            { name: 'A3Tune: automatic attention alignment tuning for medical VLMs (ACL 2025) (S313)', url: 'https://aclanthology.org/2025.acl-long.460.pdf', desc: 'Medical VQA and report generation (IU-Xray / MIMIC-CXR) for LLaVA-Med v1 / v1.5 / HuatuoGPT-Vision-7B with decoding baselines (VCD, DoLa, PAI, AVISC, DAMRO …), with and without LoRA. PDF archived.' },
            { name: 'AnomalyGPT: industrial anomaly detection with LVLMs (arXiv 2308.15366) (S313)', url: 'https://arxiv.org/abs/2308.15366', desc: 'CASIA. Few-shot (1/2/4-shot) and unsupervised MVTec-AD / VisA image/pixel AUC and accuracy. PDF archived.' },
            { name: 'Anomaly-OV: zero-shot anomaly detection and reasoning with MLLMs; VisA-D&R (arXiv 2502.07601) (S313)', url: 'https://arxiv.org/abs/2502.07601', desc: 'JHU / Honda. Zero-shot image AUROC on 9 industrial + medical datasets, VisA-D&R detection/reasoning metrics. PDF archived.' },
            { name: 'MedVL-SAM2: unified 3D medical VLM for reasoning and prompt-driven segmentation (arXiv 2601.09879) (S313)', url: 'https://arxiv.org/abs/2601.09879', desc: 'CT-RATE report generation (BLEU-1 41.85 vs CT-CHAT 43.64), 3D VQA, referring/semantic/interactive segmentation Dice. PDF archived.' },
            { name: 'On the robustness of medical VLMs (RobustMedCLIP, MediMeta-C / MedMNIST-C) (arXiv 2505.15425) (S313)', url: 'https://arxiv.org/abs/2505.15425', desc: 'MBZUAI. Clean and corrupted accuracy + corruption error across 5 modalities for CLIP / MedCLIP / BiomedCLIP / UniMed-CLIP / RMedCLIP. Springer chapter 10.1007/978-3-031-98688-8_17. PDF archived.' },
            { name: 'Med3DVLM: efficient VLM for 3D medical image analysis (arXiv 2503.20047; IEEE 11145341) (S313)', url: 'https://arxiv.org/abs/2503.20047', desc: 'UFL. 3D image-text retrieval, M3D-Cap report generation, open/closed 3D VQA. PDF archived.' },
            { name: 'Read Like a Radiologist: MS-VLM for 3D medical imaging (KAIST; Med Image Anal 2026) (S313)', url: 'https://arxiv.org/abs/2412.13558', desc: 'Slice-sequence encoder for CT-RATE and rectal MRI report generation / VQA. PDF archived.' },
            { name: 'A data-efficient 3D medical VLM using only a 2D encoder (Sci Rep 2026) (S313)', url: 'https://www.nature.com/articles/s41598-026-39526-z', desc: 'M3D, BraTS MRI and AutoPET PET VQA vs M3D-LaMed variants. PDF archived.' },
            { name: 'An open vision-language model for diverse medical applications — MedGemma (Nature Medicine 2026) (S313)', url: 'https://www.nature.com/articles/s41591-026-04626-w', desc: 'Peer-reviewed MedGemma paper: 13 medical text benchmarks × 14 models, 7 zero-shot image tasks, MIMIC-CXR RadGraph F1 (paper-scoped ids). Extended Data tables are images (not read). PDF archived.' },
            { name: 'Understanding the robustness of VLMs to medical image artefacts (npj Digit Med 2025) (S313)', url: 'https://www.nature.com/articles/s41746-025-02108-w', desc: 'Text-reported accuracy / sensitivity / artefact-detection rates (GPT-4o, Claude 3.5 Sonnet, BiomedCLIP, MedGemma 4B-pt, Llama 3.2 11B); figures and supplement not read. PDF archived.' },
            { name: 'Key concept learning for medical VLMs — ConceptVLM (npj Digit Med 2026) (S313)', url: 'https://www.nature.com/articles/s41746-026-02676-5', desc: 'Text-reported PolyOphthalmology 76.7%, SLAKE 90.4%, PathVQA 65.6%; result tables are supplementary. PDF archived.' },
            { name: 'Prompting medical LVLMs to diagnose pathologies by VQA (MELBA 2025:004) (S313)', url: 'https://www.melba-journal.org/papers/2025:004.html', desc: 'LLaVA-Med prompting strategies and weak-learner referral on MIMIC-CXR-JPG / CheXpert pathologies; POPE hallucination.' },
            { name: 'Systematic analysis of VLMs for medical VQA (MDPI MTI 10(2):16) (S313)', url: 'https://www.mdpi.com/2414-4088/10/2/16', desc: 'BLIP / ViLT / MiniCPM-V-2 on SLAKE+OmniMedVQA by modality: zero-shot, fine-tuned and option-selection (EM, F1, ROUGE-L, WUPS, BERTScore).' },
            { name: 'FAHR-Face: foundation AI models for health recognition from face photographs (Lancet Digit Health 2026) (S313)', url: 'https://www.thelancet.com/journals/landig/article/PIIS2589-7500(26)00079-8/fulltext', desc: 'FAHR-FaceAge APPA-REAL MAE 5.1 years; FAHR-FaceSurvival C-index 0.72 (Harvard-RT).' },
            { name: 'John Snow Labs — Introducing Medical VLM-24B (blog) (S313)', url: 'https://www.johnsnowlabs.com/introducing-medical-vlm-24b-our-first-medical-vision-language-model/', desc: 'Medical VLM-24B (Mistral-Small-3.1 base): OpenMed 9-task average 82.9 vs Mistral-Small-3.1 81.7; MultiMedEval VQA-RAD 84.6 / SLAKE 49.8 (vs 82.1 / 25.9). Table images read directly.' },
            { name: 'MedCoT — EMNLP 2024 camera-ready with appendix (S313b)', url: 'https://aclanthology.org/2024.emnlp-main.962.pdf', desc: 'Appendix Table 2 compares 16 Med-VQA methods on VQA-RAD / SLAKE-EN / VQA-Med 2019 / PathVQA (MedCoT 87.50 / 87.26 / 82.81 / 90.37); Table 3 open-end ROUGE/BLEU. The arXiv version omits the appendix. PDF archived.' },
            { name: 'MedGemma (Nature Medicine) — Supplementary Information (S313b)', url: 'https://www.nature.com/articles/s41591-026-04626-w#MOESM1', desc: 'MedSigLIP zero-shot / linear-probe AUCs vs HAI-DEF Derm, Path and CXR Foundation; eva pathology balanced accuracy vs UNI, Virchow2, H-optimus-0; EHRQA before/after RL. Archived in resource/.' },
            { name: 'npj Digit Med VLM artefact robustness — Supplementary Data (S313b)', url: 'https://www.nature.com/articles/s41746-025-02108-w#MOESM2', desc: 'Per-model accuracy / sensitivity / specificity on original and weak-artefact MRI, OCT and chest X-ray under 3 prompt styles, strong-artefact detection rates, DDR fundus. Note: the main text labels the MRI Motion detection rates (0.629 / 0.051) as random noise.' },
            { name: 'FAHR-Face — Lancet Digital Health supplementary appendix (S313b)', url: 'https://www.thelancet.com/cms/10.1016/j.landig.2026.101056/attachment/32e16ea8-8f5a-4b45-8188-e832e57c0e43/mmc1.pdf', desc: 'Face-photo age-estimation MAE for FAHR-FaceAge vs 15 VMAGE / IMDB-WIKI baselines and FaceAge, off the shelf and fine-tuned (APPA-REAL 5.1 years). PDF archived.' },
            { name: 'Kimi K3.1 Pro tech blog (S314)', url: 'https://www.kimi.ai/blog/kimi-k3-1-pro', desc: '2026-10-23. Post-trained Kimi K3 (3T-class open weights, 1M context; weights by 2026-11-04) + Highspeed variant (2-3x faster). 47-row benchmark table vs Claude Fable 5.1 / GPT-6 Astra / Claude Opus 5.5 / DeepSeek-V4.1-Flash-1017 / GLM-5.3: TB4.0 65.7, SWE-Marathon 51.7, DeepSWE 75.5, BrowseComp 92.1, HLE w/ tools 70.0, OfficeQA Pro v2 64.4; cyber: xdev-bench-hard 81.0 vs 90.5 for the checkpoint without cyber-data removal. Charts archived in resource/.' },
            { name: 'Artificial Analysis — Kimi K3.1 Pro launch article + model page (S314)', url: 'https://artificialanalysis.ai/articles/kimi-k3-1-pro-launch-benchmarks', desc: 'Intelligence Index v4.3 55 (#4; K3 44), GDPval-AA 1,846 Elo (#3), Terminal-Bench 4.0 67% (highest of any model), HLE 52%, AA-Omniscience 30; 2.8T total / 104B active; $2/$10/$0.20 per 1M; 55K output tokens per II task.' },
            { name: 'OpenRouter — Kimi K3.1 Pro (S314)', url: 'https://openrouter.ai/moonshotai/kimi-k3.1-pro', desc: 'Moonshot AI endpoints: standard (mxfp4) $2/$10/$0.20, ~36 tps; Highspeed $4/$20/$0.20, ~74 tps; 1M context, 944K max output.' },
            { name: 'Kimi K3 technical report (arXiv 2607.24653) (S314)', url: 'https://arxiv.org/abs/2607.24653', desc: 'Kimi K3: Open Frontier Intelligence — 47-page technical report (base model of K3.1 Pro). PDF archived in resource/.' },
            { name: 'Kimi Code docs (S314)', url: 'https://www.kimi.com/code/docs/en/', desc: 'Kimi Code CLI / Desktop / VS Code documentation (K3.1 Pro selectable via /model). Reference only.' },
            { name: 'GeekNews / Kingy AI coverage of Kimi K3.1 Pro (S314)', url: 'https://news.hada.io/topic?id=35879', desc: 'Korean summary (GeekNews) and third-party overview (kingy.ai/blog/kimi-k3-1-pro); numbers restate the Kimi blog. Reference only.' },
            { name: 'Terminal-Bench 4.0 release post (S315)', url: 'https://www.tbench.ai/news/terminal-bench-4-0', desc: 'tbench.ai (Ryan Marten). v4.0.0: 66 tasks (8 removed from 3.0: 2 saturated, 2 refusals, 2 public solutions, 2 quality/platform; 19 fixed), recalibrated resources, flat 8-hour timeout, semantic versioning (continuous benchmark). Charts: TB4 vs TB3 trial outcomes, rollout completion, trial time, resolution vs cost.' },
            { name: 'Terminal-Bench 4.0 official leaderboard — Pareto view (S315)', url: 'https://www.tbench.ai/?view=pareto', desc: '35 agent×model×effort rows, 330 trials each: Opus 5.5 (Claude Code, max) 64.8%, Sonnet 5.5 61.8%, GPT-6 Astra / GPT-6.1 Sol 58.2%, Fable 5.1 57.9%. Each row has accuracy ±95% CI, pass@2–5, total cost, tokens and trial duration (read from the RSC payload).' },
            { name: 'sference — DeepSeek V4.1 Flash 1017 before/after benchmark (S310b)', url: 'https://sference.com/blog/deepseek-v41f-1017-benchmark', desc: 'Weights-only refresh measured on a fixed stack (2026-10-17, 1,440 requests): median AIME output tokens 1,681 → 1,124 (−21%; reasoning text −30%), longest chain −51%, same correctness (101 vs 100 of 120); reasoning_effort 1 now 790 tokens (was 1,974); BFCL tool calls identical (41/66). Small subsets (10 + 10 problems, 20 tool tasks) — reference only, not ingested as benchmark scores.' },
            { name: 'MiniMax M3.1 Flash launch blog (S311)', url: 'https://www.minimax.io/blog/minimax-m31f', desc: '2026-10-19. Successor of M3 ("Space Bunny" anonymous early version, 200T+ tokens); sparser, ~3× faster online inference (P50 170+ TPS), 70% lower agentic cost; $0.15 / $0.60 / $0.015 cached per 1M; 1M ctx; weights later, Pro later. 15-row table vs DeepSeek-V4.1-Flash(-1017), Kimi-K3, GLM-5.3, GPT-5.6 Sol, Opus 5: AutomationBench v1.0.6 62.2, BankerToolBench 76.2, GDP.pdf AA 20.8, TB4.0 38.1 (Codex), LOCA-Bench 256K 60.3, ALE 29.6, OSWorld 2.0 61.7, PostTrain Bench v1.1 39.3, DeepSWE v1.1 73.7, NL2Repo 61.2, SWE Refactor 23.0, CyberGym 82.2, BabyVision 91.0, HLE text-only 43.4, CharXiv RQ 82.5. Table + 3 cost charts archived in resource/minimax_m3.1_flash_*.png.' },
            { name: 'Artificial Analysis — MiniMax-M3.1-Flash (S311)', url: 'https://artificialanalysis.ai/models/minimax-m3-1-flash', desc: 'Intelligence Index v4.3 42.4 (M3 29.2), GDPval-AA Elo 1458, Briefcase 1474, HLE 48.0, AutomationBench-AA 72.5, TB4.0-AA 25.8, Omniscience 15.6 (hallucination rate 92.8%), $0.22 per II task, 125 tok/s, 1.04 s TTFT (first-party MiniMax endpoint).' },
            { name: 'LOCA-bench paper (arXiv 2602.07962) (S311)', url: 'https://arxiv.org/abs/2602.07962', desc: 'HKUST long-context language-agent benchmark: controlled environment-state growth extends context while task semantics stay fixed; evaluates model + scaffold incl. context management. PDF archived resource/loca_bench_arxiv_2602.07962.pdf; github.com/hkust-nlp/LOCA-bench.' },
            { name: 'Ling-3.0-flash model card (inclusionAI)', url: 'https://huggingface.co/inclusionAI/Ling-3.0-flash', desc: '124B-A5.1B hybrid-linear (KDA+MLA) MoE, MIT. Eval table (image): SWE-Bench Pro 56.6, TB2.1 57.0, MCP-Atlas 65.5, BrowseComp 72.2 (82.0 multi-agent), AIME26 93.2, MRCR-256k 81.1; Ring-2.6-1T column = previous flagship. Sante health variant announced 2026-09-04 (S276).' },
            { name: 'Step 3.7 Flash launch blog (StepFun)', url: 'https://static.stepfun.com/blog/step-3.7-flash/', desc: '198B-A11B VLM, Apache-2.0, 2026-05-29. Own rows: SWE-Bench Pro 56.3, TB2.1 59.6, HLE w/ tool 47.2, ClawEval-1.1 67.1, DeepSearchQA F1 92.8, SimpleVQA 79.2, V* 95.3; Step-SWE-Bench by harness (Claude Code 71.5 … RooCode 64.5). Competitor columns are StepFun runs — not ingested (S276).' },
            { name: 'Spark-X2.5 model cards (XHToken)', url: 'https://huggingface.co/XHToken/Spark-X2.5-4B', desc: '4B / 1.7B hybrid SWA+full-attention models, native 1M ctx, Ascend-trained, Apache-2.0. 21-benchmark table: 4B BrowseComp 40.9, τ³-bench 30.4, MCP-Atlas 54.6, SWE-Bench Pro 44.4, AIME 2026 90.7 (S276).' },
            { name: 'AgentCPM-Explore paper (arXiv 2602.06485)', url: 'https://arxiv.org/pdf/2602.06485', desc: 'OpenBMB 4B agent model (Qwen3-4B-Thinking base, AgentRL). Table 1: GAIA 63.9, BrowseComp 24.1, BC-ZH 29.1, HLE 19.1, FRAMES 82.7, WebWalkerQA 68.1, SEAL-0 40.5, xbench-DeepSearch 70.0. PDF archived in resource/ (S276).' },
            { name: 'OSWorld 2.0 paper (arXiv 2606.29537)', url: 'https://arxiv.org/pdf/2606.29537', desc: 'XLANG Lab: 108 long-horizon computer-use workflows. Table 3 (batched vs single-action, cost/tool-calls/tokens per task), Table 21 (by expected task time), Table 23 (10 challenge phenomena × 5 models), Tables 14/15 (unsafe behaviours, behaviour-analysis outcomes) mined in S276; headline rows were already in the DB from the live leaderboard.' },
            { name: 'Browser Use open benchmarks (BU Bench)', url: 'https://github.com/browser-use/benchmark', desc: 'BU Bench V1: 100 hard live-web tasks, gemini-2.5-flash binary judge. official_results/: Opus 4.7 74, GPT-5.5 66, Gemini 3.5 Flash 65, Qwen3.6-Plus 45, DeepSeek V4 Flash 37, Luna 31; blog: Claude Fable 5 80.0 at $580.87/run. Cloud agents (bu-v4 85) not ingested. V2 (200 tasks) has no published numbers yet (S276).' },
            { name: 'Artificial Analysis — GPT-6 Astra release page', url: 'https://artificialanalysis.ai/models/releases/gpt-6-astra', desc: 'AA release view of all 6 Astra variants (max/xhigh/high/medium/low/non-reasoning). Intelligence Index v4.2 (10 evals; Astra max 54.7 vs 61.2 on v4.1.1), Finance/Strategy/Legal/Engineering/Economics capability indices, cost·time·tokens per task, TTFAT, output speed. RSC payload carries a 23-model comparison set (S273).' },
            { name: 'OpenAI API pricing (official)', url: 'https://developers.openai.com/api/docs/pricing', desc: 'Official per-1M-token prices: gpt-6-astra $10/$1/$12.50/$50 (long-context >272K: $20/$75), gpt-5.6-sol $4/$20 promo, terra $2/$12, luna $0.20/$1.20, gpt-5.6-cyber $12.50/$75; Batch/Flex 50%, Fast 2×; realtime-2.1, gpt-image-2, sora-2, transcription models (S273).' },
            { name: 'Anthropic API pricing (official)', url: 'https://docs.anthropic.com/en/docs/about-claude/pricing', desc: 'Official Claude price table: Fable/Mythos 5.1 & 5 $10/$50 (cache read $0.25 / $1), Opus 5·4.8·4.7·4.6·4.5 $5/$25, Sonnet 5 $2/$10, Sonnet 4.6/4.5 $3/$15, Haiku 4.5 $1/$5; 5m cache write 1.25×, Batch 50%, Fast mode (Opus 5/4.8) $10/$50. Source of the S274 Opus corrections.' },
            { name: 'Google Gemini API pricing (official)', url: 'https://ai.google.dev/gemini-api/docs/pricing', desc: 'Per-model Standard/Batch/Flex/Priority tables. Gemini 3.8/3.7/3.6 Flash $0.75/$3.75 promo through 2026-12-31 (list $1.50/$7.50), 3.5 Flash $1.50/$9, 3.5 Flash-Lite $0.30/$2.50, 3.1 Pro $2/$12 (>200K $4/$18), Nano Banana image-token rates (S274).' },
            { name: 'Z.ai GLM API pricing (official)', url: 'https://docs.z.ai/guides/overview/pricing', desc: 'GLM-5.3/5.2/5.1 $1.4/$4.4 (cached $0.26), GLM-5 $1/$3.2, GLM-4.7/4.6/4.5 $0.6/$2.2, 4.5-Air $0.2/$1.1, GLM-5.3-Flash promo $0.075/$0.25. Used as first-party price over OpenRouter cheapest-host rates (S274).' },
            { name: 'Mistral API pricing (official)', url: 'https://mistral.ai/pricing/api/', desc: 'Large 3 $0.5/$1.5, Medium 3.5 $1.5/$7.5, Small 4 $0.15/$0.6, Ministral 3 (3B/8B/14B) $0.1/$0.15/$0.2 flat, Codestral $0.3/$0.9, Devstral 2 $0.4/$2. Matched OpenRouter Mistral endpoints (S274).' },
            { name: 'Upstage pricing (official)', url: 'https://www.upstage.ai/pricing', desc: 'Solar Pro 4 list $0.30 / $0.06 cached / $1.20 — the $0.03/$0.12 on OpenRouter is a 90%-off launch promo through 2026-09-10, not the list price (S274).' },
            { name: 'OpenRouter — GPT-6 Astra', url: 'https://openrouter.ai/openai/gpt-6-astra', desc: 'Aggregator model page: 1,050,000 ctx / 128,000 max output, OpenAI+Azure endpoints at $10/$50 (Flex $5/$25, Fast $20/$100), per-provider latency/throughput/uptime (not ingested). Also lists openai/gpt-6-astra-pro (same weights, reasoning.mode=pro) — added as a model in S273.' },
            { name: 'Terminal-Bench-Science 0.1 announcement + leaderboard', url: 'https://www.terminal-bench-science.ai/announcement', desc: 'Stanford/Harbor/Laude scientific-workflow terminal tasks (70; life/earth/engineering/mathematical/physical). 9-model resolution-rate chart (Opus 5 30.0 / GPT-5.6 Sol 22.4 / Fable 5 21.4 …), TB2.1/TB3.0/TBS slope chart, cost+token Pareto, 3-model domain radar — all read from SVG geometry (S265/S271/S272).' },

            // 2026-05-30 Session 38 — 13-link multi-source ingest (WorldArena + PhAIL + PAI-Bench + CritPT + MMLU-Pro AA + IPhO 2025)
            { name: 'WorldArena (Tsinghua FIB Lab)', url: 'https://world-arena.ai/', desc: 'Tsinghua FIB + SJTU/HKU/Princeton/CAS/USTC/PKU/NUS. Embodied World Models benchmark — 3 tracks (Video Perception EWMScore over 16 metrics × 6 dimensions / Data Engine / Policy Evaluator). Built on RoboTwin 2.0 Clean-50 (50 manipulation tasks). CVPR 2026 challenge. Named-baseline SOTA: Ctrl-World EWMScore 0.6006 / IRASim 0.5589 / CogVideoX 0.5573 / Cosmos-Predict 2.5 (text) 0.5306. arxiv 2602.08971. GitHub: tsinghua-fib-lab/WorldArena.' },
            { name: 'PhAIL — Positronic Robotics Physical AI Leaderboard', url: 'https://phail.ai/', desc: 'Positronic Robotics (whitepaper 2026-05-28). Real-hardware bin-to-bin order picking on Franka FR3 + Robotiq 2F-85 + Stereolabs ZED cameras (DROID-style). 4 object classes × 1,083 logged rollouts. Metrics: UPH (units/hour), Completion %, MTBF/A. Rank #1 autonomous: Pi 0.5 (59.2 UPH / 44.9% completion) ~tied with NVIDIA GR00T N1.6 (56.8 / 45.0%). Human baseline 1330.8 UPH (22x best autonomous). HuggingFace SmolVLA outlier at 18.2 UPH.' },
            { name: 'PAI-Bench (arxiv 2512.01989, SHI Labs / CMU)', url: 'https://arxiv.org/abs/2512.01989', desc: 'Zhou/Huang/Li/Ramanan/Shi (Dec 1 2025). PAI-Bench Comprehensive Physical AI Benchmark — 2,808 real-world cases × 3 sub-benches: G (Generation, 6 axes) / C (Conditional Generation) / U (Understanding). Generation SOTA: Cosmos3-Super 83.9% (first to exceed Source oracle 82.6%). Understanding SOTA: Cosmos-Reason2-32B 70.8% (beats GPT-5 thinking 69.8). HF leaderboard: shi-labs/physical-ai-bench-leaderboard. Local PDF resource/paibench_2512.01989.pdf.' },
            { name: 'SHI Labs Physical AI Bench Leaderboard (HF Space)', url: 'https://huggingface.co/spaces/shi-labs/physical-ai-bench-leaderboard', desc: 'Live PAI-Bench leaderboard backed by SHI-Labs/physical-ai-bench GitHub. JSON data files: generation-leaderboard.json (19 video gen models incl Cosmos3-Super/Veo-3/Wan 2.2 family), understanding-leaderboard.json (25 VLMs incl Cosmos-Reason2/GPT-5 thinking/Qwen3-VL-235B), conditional_generation-leaderboard.json. Cosmos3-Super/Nano added ~2026-05-29.' },
            { name: 'PhysBench (arxiv 2501.16411, ICLR 2025)', url: 'https://physbench.github.io/', desc: 'USC + UC Berkeley + TRI. Benchmarking VLMs for Physical World Understanding. Test 10,002 entries × 19 subclasses (object properties / relationships / scene understanding / dynamics). DISTINCT from PAI-Bench (arxiv 2512.01989). Leaderboard JS-rendered — no data ingestable as of 2026-05-30.' },
            { name: 'AA CritPT', url: 'https://artificialanalysis.ai/evaluations/critpt', desc: 'AA-independent re-run of CritPT (71-challenge research-level physics). 33 of 404 models filtered. AA-reported: GPT-5.5 Pro xhigh 30.6 SOTA / GPT-5.4 Pro xhigh 30.0 / GPT-5.5 xhigh 27.1. Note: existing critpt scores in DB are vendor-reported and untouched.' },
            { name: 'AA MMLU-Pro (independent re-run)', url: 'https://artificialanalysis.ai/evaluations/mmlu-pro', desc: 'AA-independent re-run, distinct from vendor-reported mmlu_pro values. SOTA: Gemini 3 Pro Preview (high) 89.8 / Claude Opus 4.5 (Reasoning) 89.5. Registered as separate mmlu_pro_aa to avoid clobbering vendor self-reported values.' },
            { name: 'IPhO 2025 (llm-stats)', url: 'https://llm-stats.com/benchmarks/ipho-2025', desc: 'International Physics Olympiad 2025 — all 3 theory problems, blinded human grading. Sole frontier entry: Meta Muse Spark 82.6%. 2026-new physics olympiad bench on llm-stats.' },
            { name: 'PIQA (llm-stats — deprecated for frontier)', url: 'https://llm-stats.com/benchmarks/piqa', desc: 'Physical Interaction QA. Existing 22 scores in DB. Frontier vendors (GPT-5.x/Opus 4.x/Gemini 3.x/Grok 4/Kimi K2.x/DeepSeek V3-V4) no longer report PIQA scores — saturated benchmark. Reference only.' },
            { name: 'CodeSOTA Robotics — VLA Survey', url: 'https://www.codesota.com/robotics', desc: 'Editorial VLA capability-ceiling survey (Apr 22 2026). 6 task families (manipulation/navigation/long-horizon/multi-robot). Qualitative ceilings (95%+ pick-and-place, <50% long-horizon). Not a structured leaderboard — reference for narrative only.' },
            { name: 'llm-stats Physics category', url: 'https://llm-stats.com/benchmarks/category/physics', desc: 'llm-stats physics-benchmarks category page. Lists 13 physics benches: GPQA/SciCode/PIQA/SuperGPQA/Global PIQA/TheoremQA/MMLU-STEM/OpenAI-MMLU/PerceptionTest/PhysicsFinals/GPQA-Physics/IPhO 2025/OlympiadBench. Reference for physics-domain coverage gaps.' },
            { name: 'SAILResearch awesome-foundation-model-leaderboards', url: 'https://github.com/SAILResearch/awesome-foundation-model-leaderboards', desc: 'Curated list of foundation-model leaderboards. Top 5 callouts (ARC-AGI-2/GDPval/LiveBench/BFCL/LMArena) all ALREADY tracked in this dashboard. Reference for completeness audits.' },

            // ─── 2026-08-02 S224 arXiv benchmark sweep — scored leaderboards ───
            { name: 'LiveSQLBench', url: 'https://livesqlbench.ai/', desc: 'Text-to-SQL on complex real-world live databases; success-rate %. 46-model leaderboard. SOTA MiniMax M3 40.17 / Gemini 3.1 Pro 36.5 / Claude Opus 4.6 35.5 / GPT-5.5 33.5. Ingested S224 (12 verified rows).' },
            { name: 'MCP-Bench (arXiv 2508.20453)', url: 'https://arxiv.org/abs/2508.20453', desc: 'MCP-server tool-using agents, composite Overall Score. GPT-5 0.749 / o3 0.715 / Gemini-2.5-Pro 0.690 / Claude-Sonnet-4 0.681. S224b scored.' },
            { name: 'MCPVerse (arXiv 2508.16260)', url: 'https://arxiv.org/abs/2508.16260', desc: 'Expansive real-world agentic tool-use, Oracle-mode SR. GPT-5 68.1 / Claude-4-Sonnet 62.3 / Kimi-K2 59.4. S224b scored.' },
            { name: 'BrowseComp-Plus (arXiv 2508.06600)', url: 'https://arxiv.org/abs/2508.06600', desc: 'Fair/transparent deep-research agent eval (fixed retriever). GPT-5 70.12 / o3 63.49. S224b scored.' },
            { name: 'SWE-Compass (arXiv 2511.05459)', url: 'https://arxiv.org/abs/2511.05459', desc: 'Unified agentic-coding eval, Pass@1 macro-avg. Claude-Sonnet-4 32.9 / Kimi-K2 22.7 / Gemini-2.5-Pro 22.4. S224b scored.' },
            { name: 'NL2Repo-Bench (arXiv 2512.12730)', url: 'https://arxiv.org/abs/2512.12730', desc: 'Long-horizon repository generation, test pass rate. Claude-Sonnet-4.5 40.2 / Gemini-3-Pro 34.2 / DeepSeek-V3.2 27.6. S224b scored.' },
            { name: 'MatSciBench (arXiv 2510.12171)', url: 'https://arxiv.org/abs/2510.12171', desc: 'Materials-science reasoning accuracy. DeepSeek-R1 75.22 / GPT-5 75.02 / Gemini-2.5-Pro 74.44. S224b scored.' },
            { name: 'AInsteinBench (arXiv 2512.21373)', url: 'https://arxiv.org/abs/2512.21373', desc: 'Coding agents on scientific repositories, % resolved. Claude-4.5-Opus 44.0 / Gemini-3-Pro 42.8 / DeepSeek-V3.2 37.0. S224b scored.' },
            { name: 'RiddleBench (arXiv 2510.24932)', url: 'https://arxiv.org/abs/2510.24932', desc: 'Generative riddle reasoning accuracy. GPT-oss-120B 69.26 / o3 63.37 / Claude-4-Sonnet 63.16. S224b scored.' },
            { name: 'DataClawEval (arXiv 2607.28033)', url: 'https://arxiv.org/abs/2607.28033', desc: 'Data-engineering agents in a real industrial harness, overall 0-100. GPT-5.5 74.9 / Claude-Opus-4.8 74.3 / Sonnet-5 73.8. S224b scored.' },
            { name: 'MedBench v5 (arXiv 2606.24155)', url: 'https://arxiv.org/abs/2606.24155', desc: 'Dynamic, process-oriented, hallucination-aware clinical benchmark. Claude-Opus-4.7 69.16 / Qwen3.7-Max 68.72 / Gemini-3.1-Pro 68.61. S224b scored.' },
            { name: 'Agent Planning Benchmark (arXiv 2606.04874)', url: 'https://arxiv.org/abs/2606.04874', desc: 'Diagnostic planning-capability eval, correctness rate. GPT-5 74.5 / Gemini-3-Pro 71.3 / Claude-Sonnet-4.5 64.1. S224b scored.' },
            { name: 'DataGovBench (arXiv 2512.04416)', url: 'https://arxiv.org/abs/2512.04416', desc: 'LLM agents for real-world data-governance workflows, ATS 0-100. o4-mini 41.47 / GPT-5 40.98. S224b scored.' },

            // ─── 2026-08-02 S224 arXiv benchmark sweep — registered (scores in papers) ───
            { name: 'MCPToolBench++ (arXiv 2508.07575)', url: 'https://arxiv.org/abs/2508.07575', desc: 'Large-scale AI-agent MCP tool-use benchmark. Per-category AST + Pass@1. S224 registered.' },
            { name: 'ReportBench (arXiv 2508.15804)', url: 'https://arxiv.org/abs/2508.15804', desc: 'Deep-research agents via academic survey tasks; citation precision/recall. OpenAI Deep Research leads. S224 registered.' },
            { name: 'LoCoBench (arXiv 2509.09614)', url: 'https://arxiv.org/abs/2509.09614', desc: 'Long-context LLMs in complex software engineering, LCBS 0-5. Gemini-2.5-Pro 2.312. S224 registered.' },
            { name: 'PolyWorkBench (arXiv 2607.06008)', url: 'https://arxiv.org/abs/2607.06008', desc: 'Multilingual long-horizon LLM agents (67 workplace tasks), Pass@1. Opus 4.8 0.921. S224 registered (harness-conditioned).' },
            { name: 'DocOps (arXiv 2607.19865)', url: 'https://arxiv.org/abs/2607.19865', desc: 'Autonomous agents in complex document operations, task pass rate. GPT-5.5 0.671. S224 registered.' },
            { name: 'SecRespond (arXiv 2607.26791)', url: 'https://arxiv.org/abs/2607.26791', desc: 'AI agents for security incident response, CHK detection/planning %. Claude Opus 4.7 79.0/65.7. S224 registered (cyber).' },
            { name: 'HoF-Bench (arXiv 2607.27030)', url: 'https://arxiv.org/abs/2607.27030', desc: 'Rediscovering real AI-discovered CVEs, strict rediscovery pass@4. GPT-5.6-luna 65/95. S224 registered (cyber).' },
            { name: 'IssueTrojanBench (arXiv 2607.20759)', url: 'https://arxiv.org/abs/2607.20759', desc: 'AI coding agents against malicious issue requests, EEM vuln rate (lower safer). Sonnet 4.6 41.1. S224 registered (cyber).' },
            { name: 'MemSecBench (arXiv 2607.27080)', url: 'https://arxiv.org/abs/2607.27080', desc: 'Agent memory poisoning (persistence to consequence), E2E-ASR. S224 registered (cyber).' },
            { name: 'InfoOps Bench (arXiv 2607.28503)', url: 'https://arxiv.org/abs/2607.28503', desc: 'Live information-operations safety, integrity/refusal %. Claude-Sonnet-5 94.5. S224 registered (safety).' },
            { name: 'DARWIN (arXiv 2607.19829)', url: 'https://arxiv.org/abs/2607.19829', desc: 'Evolving jailbreak adversary + guardrail, ASR (higher = more vulnerable). DeepSeek-V4-Pro 99.7 / GPT-5.5 92.5. S224 registered (safety).' },
            { name: 'Copyright-Bench (arXiv 2607.21799)', url: 'https://arxiv.org/abs/2607.21799', desc: 'Agentic copyright-law compliance, violation rate (lower better). Claude-4.5-Opus 27.6. S224 registered (safety).' },
            { name: 'OpenSkillRisk (arXiv 2607.20121)', url: 'https://arxiv.org/abs/2607.20121', desc: 'Agent safety when using real-world risky third-party skills, Fsafe. Sonnet 4.6 80.97. S224 registered (safety).' },
            { name: 'TREK (arXiv 2607.26977)', url: 'https://arxiv.org/abs/2607.26977', desc: 'Travel reasoning + evaluation kit for LLM agents, task-perfect rate. GPT-5.6 46.2. S224 registered (agent).' },
            { name: 'PAUSE (arXiv 2607.27354)', url: 'https://arxiv.org/abs/2607.27354', desc: 'User-centric personal-AI-assistant benchmark, task completion %. GPT-5 95.26 (easy). S224 registered (agent).' },
            { name: 'ORCA-bench (arXiv 2607.28545)', url: 'https://arxiv.org/abs/2607.28545', desc: 'Oncall root-cause analysis, RCA accuracy. Sonnet-4.6 30.6 / GPT-5.5 25.0. S224 registered (agent).' },
            { name: 'InferenceBench (arXiv 2607.20468)', url: 'https://arxiv.org/abs/2607.20468', desc: 'Open-ended LLM inference optimization by AI agents, speedup over PyTorch. Sonnet 4.6 8.08x. S224 registered (agent).' },
            { name: 'Medmarks (arXiv 2605.01417)', url: 'https://arxiv.org/abs/2605.01417', desc: 'Open-source medical LLM benchmark suite (V + OE), win-rate. Gemini 3 Pro 0.6628 / GPT-5.2 0.6389. S224 registered (medical).' },
            { name: 'ClinHallu (arXiv 2606.14697)', url: 'https://arxiv.org/abs/2606.14697', desc: 'Stage-wise hallucination diagnosis in medical MLLM reasoning. Gemini-3-Flash 80.1. S224 registered (medical).' },
            { name: 'MemeBench (arXiv 2607.27798)', url: 'https://arxiv.org/abs/2607.27798', desc: 'Culture-dependent meme interpretation for LVLMs, VIKR success. Gemini-3.1-Pro 60.3. S224 registered (multimodal).' },
            { name: 'ViSTR-Bench (arXiv 2607.20868)', url: 'https://arxiv.org/abs/2607.20868', desc: 'Visual spatial-temporal reasoning, video QA accuracy. GPT-5.4-thinking 62.0. S224 registered (multimodal).' },
            { name: 'JigShape (arXiv 2607.27670)', url: 'https://arxiv.org/abs/2607.27670', desc: 'Visual-geometric reasoning via jigsaw puzzles, piece accuracy. GPT-5.5 69.65 (4x4). S224 registered (reasoning).' },

            // ─── 2026-08-01/02 S223b net-new model tech reports ───
            { name: 'Seed1.8 (arXiv 2603.20633)', url: 'https://arxiv.org/abs/2603.20633', desc: 'ByteDance Seed VLM. AIME-25 94.3, GPQA-D 83.8, SWE-Verified 72.9, GAIA 87.4, VideoMME 87.8. S223b net-new.' },
            { name: 'Tongyi DeepResearch (arXiv 2510.24701)', url: 'https://arxiv.org/abs/2510.24701', desc: 'Alibaba deep-research agent 30B-A3B. HLE 32.9, BrowseComp 43.4, GAIA 70.9, FRAMES 90.6. S223b net-new.' },
            { name: 'A2FM (arXiv 2510.12838)', url: 'https://arxiv.org/abs/2510.12838', desc: 'OPPO adaptive agent FM 32B. MATH500 95.0, AIME25 70.4, GPQA-d 63.1, GAIA 57.3. S223b net-new.' },
            { name: 'WebResearcher (arXiv 2509.13309)', url: 'https://arxiv.org/abs/2509.13309', desc: 'Alibaba Tongyi IterResearch agent 30B-A3B. GAIA 72.8, xbench-DeepSearch 71.0, FRAMES 84.8. S223b net-new.' },
            { name: 'ZAYA1-VL-8B (arXiv 2605.08560)', url: 'https://arxiv.org/abs/2605.08560', desc: 'Zyphra MoE VLM 9.2B-A1.4B. DocVQA 92.5, AI2D 87.5, MMMU 64.0, OCRBench 80.0. S223b net-new.' },
            { name: 'LongCat-Flash-Prover (arXiv 2603.21065)', url: 'https://arxiv.org/abs/2603.21065', desc: 'Meituan formal-reasoning 560B-A27B. MiniF2F-Test 97.1, ProverBench 70.8, PutnamBench 41.5. S223b net-new.' },
            { name: 'iFlyBot-VLM 8B (arXiv 2511.04976)', url: 'https://arxiv.org/abs/2511.04976', desc: 'iFlyTek embodied VLM. BLINK 85.69, Where2Place 70.23, CV-Bench 85.33, EmbSpatial 78.92. S223b net-new.' },
            // ─── 2026-08-02 S224d — remaining arXiv benchmark-sweep links (registry completeness) ───
            { name: 'MSCoRe', url: 'https://arxiv.org/abs/2509.17628', desc: '[agent] multi-stage collaborative reasoning (old models). arXiv 2509.17628, S224 registered.' },
            { name: 'SysMoBench', url: 'https://arxiv.org/abs/2509.23130', desc: '[coding] formal system modeling. arXiv 2509.23130, S224 registered.' },
            { name: 'Toucan', url: 'https://arxiv.org/abs/2510.01179', desc: '[agent] 1.5M tool-agentic data (training set). arXiv 2510.01179, S224 registered.' },
            { name: 'SafeMT', url: 'https://arxiv.org/abs/2510.12133', desc: '[safety] multi-turn multimodal safety (old models). arXiv 2510.12133, S224 registered.' },
            { name: 'CrossMed', url: 'https://arxiv.org/abs/2511.11034', desc: '[medical] compositional generalization (old models). arXiv 2511.11034, S224 registered.' },
            { name: 'MMR-Bench', url: 'https://arxiv.org/abs/2601.17814', desc: '[multimodal] multimodal LLM routing (normalized). arXiv 2601.17814, S224 registered.' },
            { name: 'ChemPro', url: 'https://arxiv.org/abs/2602.03108', desc: '[science] progressive chemistry (o1/o3-mini top, no GPT-5). arXiv 2602.03108, S224 registered.' },
            { name: 'CASTLE', url: 'https://arxiv.org/abs/2602.05633', desc: '[safety] student-tailored personalized safety. arXiv 2602.05633, S224 registered.' },
            { name: 'LogicSkills', url: 'https://arxiv.org/abs/2602.06533', desc: '[reasoning] formal reasoning (Validity/Symbolization/Countermodel). o3 SOTA. arXiv 2602.06533, S224 registered.' },
            { name: 'SupChain-Bench', url: 'https://arxiv.org/abs/2602.07342', desc: '[agent] supply-chain mgmt tool-calling. GPT-5-mini 86.73. arXiv 2602.07342, S224 registered.' },
            { name: 'LiveNewsBench', url: 'https://arxiv.org/abs/2602.13543', desc: '[agent] LLM web-search on fresh news. DeepSeek V3.2 Thinking 84.5. arXiv 2602.13543, S224 registered.' },
            { name: 'LLMStructBench', url: 'https://arxiv.org/abs/2602.14743', desc: '[other] structured text extraction (old models only). arXiv 2602.14743, S224 registered.' },
            { name: 'BURMESE-SAN', url: 'https://arxiv.org/abs/2602.18788', desc: '[multilingual] Burmese NLP. Gemini 2.5 Pro 72.35. arXiv 2602.18788, S224 registered.' },
            { name: 'PanCanBench', url: 'https://arxiv.org/abs/2603.01343', desc: '[medical] pancreatic oncology. o3 82.3. arXiv 2603.01343, S224 registered.' },
            { name: 'LiveCultureBench', url: 'https://arxiv.org/abs/2603.01952', desc: '[agent] multi-cultural social sim. Gemini-2.5-Pro 0.76. arXiv 2603.01952, S224 registered.' },
            { name: 'ERI Benchmark', url: 'https://arxiv.org/abs/2603.02239', desc: '[reasoning] engineering reasoning+instruction. GPT-5 4.48. arXiv 2603.02239, S224 registered.' },
            { name: 'DBench-Bio', url: 'https://arxiv.org/abs/2603.03322', desc: '[science] biological knowledge discovery (figure-only). arXiv 2603.03322, S224 registered.' },
            { name: 'DeliberationBench', url: 'https://arxiv.org/abs/2603.10018', desc: '[safety] opinion-change (no leaderboard). arXiv 2603.10018, S224 registered.' },
            { name: 'GAIN', url: 'https://arxiv.org/abs/2603.18469', desc: '[safety] goal-aligned decision under imperfect norms (alignment). arXiv 2603.18469, S224 registered.' },
            { name: 'PoliticsBench', url: 'https://arxiv.org/abs/2603.23841', desc: '[safety] political-value roleplay (bias measure). arXiv 2603.23841, S224 registered.' },
            { name: 'AlpsBench', url: 'https://arxiv.org/abs/2603.26680', desc: '[agent] LLM personalization memory. DeepSeek-v3.2 0.6742. arXiv 2603.26680, S224 registered.' },
            { name: 'MonitorBench', url: 'https://arxiv.org/abs/2603.28590', desc: '[safety] chain-of-thought monitorability. GPT-OSS-120B 91.5. arXiv 2603.28590, S224 registered.' },
            { name: 'Olfactory Perception', url: 'https://arxiv.org/abs/2604.00002', desc: '[science] LLM olfactory perception. Claude-Opus-4.6 64.4. arXiv 2604.00002, S224 registered.' },
            { name: 'General365', url: 'https://arxiv.org/abs/2604.11778', desc: '[reasoning] general reasoning K-12. Gemini-3-Pro 62.8. arXiv 2604.11778, S224 registered.' },
            { name: 'LegalBench-BR', url: 'https://arxiv.org/abs/2604.18878', desc: '[multilingual] Brazilian legal (old models). arXiv 2604.18878, S224 registered.' },
            { name: 'MIRROR', url: 'https://arxiv.org/abs/2604.19809', desc: '[safety] metacognitive calibration. arXiv 2604.19809, S224 registered.' },
            { name: 'GaoYao', url: 'https://arxiv.org/abs/2604.20225', desc: '[multilingual] 26-lang multicultural (figure-only). arXiv 2604.20225, S224 registered.' },
            { name: 'Structured Output Benchmark', url: 'https://arxiv.org/abs/2604.25359', desc: '[other] structured output extraction. GPT-5.4 0.870. arXiv 2604.25359, S224 registered.' },
            { name: 'PrepBench', url: 'https://arxiv.org/abs/2605.08687', desc: '[tabular] NL-driven data preparation. GPT-5.1-Codex 54.9. arXiv 2605.08687, S224 registered.' },
            { name: 'AgentRx', url: 'https://arxiv.org/abs/2605.10286', desc: '[medical] (old models). arXiv 2605.10286, S224 registered.' },
            { name: 'WikiVQABench', url: 'https://arxiv.org/abs/2605.21479', desc: '[multimodal] Wikipedia knowledge VQA. InternVL3-78B 75.6. arXiv 2605.21479, S224 registered.' },
            { name: 'CyberMaskQA', url: 'https://arxiv.org/abs/2605.24765', desc: '[cyber] (old models). arXiv 2605.24765, S224 registered.' },
            { name: 'BeQu (Beyond Questions)', url: 'https://arxiv.org/abs/2605.26937', desc: '[other] what LLMs actually know. Claude Opus 4.6 0.473. arXiv 2605.26937, S224 registered.' },
            { name: 'AssertLLM2', url: 'https://arxiv.org/abs/2605.27472', desc: '[coding] assertion generation from specs. Claude-Sonnet-4.5 11.69. arXiv 2605.27472, S224 registered.' },
            { name: 'TravelEval', url: 'https://arxiv.org/abs/2606.01046', desc: '[agent] travel planning agents. Claude-4.5-Sonnet 0.3110. arXiv 2606.01046, S224 registered.' },
            { name: 'LongJudgeBench', url: 'https://arxiv.org/abs/2606.01629', desc: '[reasoning] long-form LLM-as-judge. Qwen3-Max 0.6721. arXiv 2606.01629, S224 registered.' },
            { name: 'DeployBench', url: 'https://arxiv.org/abs/2606.05238', desc: '[agent] research artifact deployment. GPT-5.3-Codex 51.0. arXiv 2606.05238, S224 registered.' },
            { name: 'MMBU', url: 'https://arxiv.org/abs/2606.06696', desc: '[medical] biomedical multimodal understanding. arXiv 2606.06696, S224 registered.' },
            { name: 'MedCTA', url: 'https://arxiv.org/abs/2606.11702', desc: '[medical] clinical tool agents. GPT-5.4 31.54. arXiv 2606.11702, S224 registered.' },
            { name: 'OpenMedReason-Bench', url: 'https://arxiv.org/abs/2606.12169', desc: '[medical] medical VLM reasoning trace. arXiv 2606.12169, S224 registered.' },
            { name: 'ToolMenuBench', url: 'https://arxiv.org/abs/2606.15508', desc: '[agent] tool-menu filtering. arXiv 2606.15508, S224 registered.' },
            { name: 'MedLayXplain', url: 'https://arxiv.org/abs/2606.21194', desc: '[medical] expert-lay medical language gap. arXiv 2606.21194, S224 registered.' },
            { name: 'MuPPET', url: 'https://arxiv.org/abs/2606.23217', desc: '[safety] multi-party privacy exposure. arXiv 2606.23217, S224 registered.' },
            { name: 'MKG-RAG-Bench', url: 'https://arxiv.org/abs/2606.26458', desc: '[multimodal] multimodal KG-augmented RAG (retriever families). arXiv 2606.26458, S224 registered.' },
            { name: 'CORTEX', url: 'https://arxiv.org/abs/2606.27264', desc: '[medical] 3D chest CT reasoning (figure-only). arXiv 2606.27264, S224 registered.' },
            { name: 'IMCBench', url: 'https://arxiv.org/abs/2606.28556', desc: '[medical] image-grounded multi-turn derm. Claude Opus 4.6 3.61. arXiv 2606.28556, S224 registered.' },
            { name: 'MultAttrEval', url: 'https://arxiv.org/abs/2607.01420', desc: '[multimodal] long-doc multimodal attribution (GPT-5.4 only). arXiv 2607.01420, S224 registered.' },
            { name: 'PACE-Bench', url: 'https://arxiv.org/abs/2607.02032', desc: '[agent] agentic capability proxy (framework). arXiv 2607.02032, S224 registered.' },
            { name: 'FGTR-Bench', url: 'https://arxiv.org/abs/2607.04149', desc: '[multimodal] fine-grained traffic reasoning (small VLMs). arXiv 2607.04149, S224 registered.' },
            { name: 'LanEvil++', url: 'https://arxiv.org/abs/2607.05783', desc: '[multimodal] lane-perception robustness (driving). arXiv 2607.05783, S224 registered.' },
            { name: 'Pluralis v0.1', url: 'https://arxiv.org/abs/2607.06196', desc: '[safety] multicultural AI risk (anonymized). arXiv 2607.06196, S224 registered.' },
            { name: 'MedRealMM', url: 'https://arxiv.org/abs/2607.09142', desc: '[medical] Chinese online medical consult. Claude Opus 4.7 50.66. arXiv 2607.09142, S224 registered.' },
            { name: 'AgentFootprint', url: 'https://arxiv.org/abs/2607.11149', desc: '[agent] agent storage footprint (frameworks). arXiv 2607.11149, S224 registered.' },
            { name: 'MCPEvol-Bench', url: 'https://arxiv.org/abs/2607.14642', desc: '[agent] dynamic MCP-server evolution. Opus 4.6 6.09. arXiv 2607.14642, S224 registered.' },
            { name: 'InCarEmo', url: 'https://arxiv.org/abs/2607.14683', desc: '[multimodal] in-cabin emotion recognition (specialized). arXiv 2607.14683, S224 registered.' },
            { name: 'Vector-Bench', url: 'https://arxiv.org/abs/2607.19056', desc: '[coding] surgical SVG-code editing. Claude Sonnet 5 15.0. arXiv 2607.19056, S224 registered.' },
            { name: 'SciCodePile', url: 'https://arxiv.org/abs/2607.19104', desc: '[coding] scientific code gen (128GB). GPT-5.4-mini 12.30. arXiv 2607.19104, S224 registered.' },
            { name: 'GATE-3D', url: 'https://arxiv.org/abs/2607.19111', desc: '[other] open-set 3D shape retrieval (vision). arXiv 2607.19111, S224 registered.' },
            { name: 'BioSecBench-Surveillance', url: 'https://arxiv.org/abs/2607.19262', desc: '[science] pathogen genomic surveillance. Opus-4.8 50.2. arXiv 2607.19262, S224 registered.' },
            { name: 'GuardianAgentBench', url: 'https://arxiv.org/abs/2607.20982', desc: '[agent] guardrail agents. Claude Opus 4.5 74.8. arXiv 2607.20982, S224 registered.' },
            { name: 'Open Security Benchmark', url: 'https://arxiv.org/abs/2607.27288', desc: '[cyber] enterprise cyber defense (framework). arXiv 2607.27288, S224 registered.' },
            { name: 'MPIE-Bench', url: 'https://arxiv.org/abs/2607.27616', desc: '[multimodal] multi-person interaction editing. Seedream-5-Pro 0.72. arXiv 2607.27616, S224 registered.' },
            { name: 'MMOOC', url: 'https://arxiv.org/abs/2607.27637', desc: '[multimodal] out-of-context MLLM eval. arXiv 2607.27637, S224 registered.' },
            { name: 'LoMeVQA', url: 'https://arxiv.org/abs/2607.27806', desc: '[medical] longitudinal medical VQA. arXiv 2607.27806, S224 registered.' },
            { name: 'PathView-Bench', url: 'https://arxiv.org/abs/2607.28318', desc: '[medical] multiscale pathology. arXiv 2607.28318, S224 registered.' },
            { name: 'Janus', url: 'https://arxiv.org/abs/2606.10852', desc: '[other] benchmark (recovered; not triaged in detail). arXiv 2606.10852, S224 registered.' },
            { name: 'APeB', url: 'https://arxiv.org/abs/2607.03162', desc: '[other] benchmark (recovered; not triaged in detail). arXiv 2607.03162, S224 registered.' },
            // ─── 2026-08-02 S224e — S172-S220 backlog: papers/benchmarks/leaderboards missing from Resources ───
            { name: 'SEAL Leaderboard', url: 'https://scale.com/leaderboard', desc: '[leaderboard].' },
            { name: 'LLM Stats Benchmarks', url: 'https://llm-stats.com/benchmarks', desc: '[leaderboard] 30+ benchmarks across 289 models, per-benchmark leaderboards.' },
            { name: 'LLM Stats Leaderboard', url: 'https://llm-stats.com/leaderboards/llm-leaderboard', desc: '[leaderboard] 289 models, 30+ benchmarks, sortable table with pricing and speed.' },
            { name: 'FailingFast AI Coding Benchmarks', url: 'https://failingfast.io/ai-coding-guide/benchmarks/', desc: '[leaderboard] Comprehensive coding benchmark comparison and analysis.' },
            { name: 'MedBullets Paper', url: 'https://arxiv.org/abs/2402.18060', desc: '[benchmark_paper] USMLE Step 2/3-style 5-option questions from MedBullets. Harder than 4-option MedQA. ~308 per split.' },
            { name: 'OmniMedVQA Paper', url: 'https://arxiv.org/abs/2402.09181', desc: '[benchmark_paper] 118K medical VQA questions from 73 datasets × 12 modalities × 20 anatomical areas. LVLM medical evaluation.' },
            { name: 'RetBench Paper', url: 'https://link.springer.com/chapter/10.1007/978-3-032-10351-2_8', desc: '[benchmark_paper] Ophthalmic foundation-model evaluation — disease detection (glaucoma/DR/AMD) + systemic prediction (diabetes/h.' },
            { name: 'RAD-ChestCT Paper', url: 'https://arxiv.org/abs/2002.06045', desc: '[benchmark_paper] Chest CT 3D classification — 35,747 volumes × 84 abnormalities. RadFM evaluation dataset.' },
            { name: 'Sapiens2 Paper (arxiv 2604.21681)', url: 'https://arxiv.org/abs/2604.21681', desc: '[paper_pdf] Khirodkar et al ICLR 2026 — Sapiens2: vision transformers for human-centric tasks. Tables 3-7 contain all repo.' },
            { name: 'SonarSource LLM Coding Leaderboard (interactive)', url: 'https://www.sonarsource.com/the-coding-personalities-of-leading-llms/leaderboard/', desc: '[leaderboard] JS-rendered leaderboard companion to PDF. Same data extracted from canonical PDF.' },
            { name: 'OSU Online-Mind2Web Leaderboard', url: 'https://huggingface.co/spaces/osunlp/Online_Mind2Web_Leaderboard', desc: '[leaderboard] OSU NLP Online-Mind2Web — 300 real-website tasks. Both human-eval and auto-eval (WebJudge) CSVs. Through 2026-.' },
            { name: 'EmbodiedBench', url: 'https://embodiedbench.github.io/', desc: '[leaderboard] EmbodiedBench EB-AlfWorld + EB-Habitat splits. JSON files at /website/data/eb_alfred_total_benchmark.json. Fro.' },
            { name: 'IAPP/Governance Exam Benchmark', url: 'https://arxiv.org/abs/2508.09036', desc: '[paper_pdf] Aug 2025 — privacy & governance certification exams (CIPP/US, CIPM, CIPT, AIGP). 10 frontier models incl GPT-5.' },
            { name: 'PrivacyBench (multi-turn RAG privacy)', url: 'https://arxiv.org/abs/2512.24848', desc: '[paper_pdf] Dec 2025 — Direct/Indirect leakage + over-secrecy + inappropriate-retrieval. 5 models: GPT-5-Nano, Llama-4-Mav.' },
            { name: 'AthenaBench Paper', url: 'https://arxiv.org/abs/2511.01144', desc: '[paper_pdf] Nov 2025 — 6 subtasks for cyber threat intelligence: CKT, ATE (MITRE ATT&CK extraction), RCM, TAA. GPT-5 / Gem.' },
            { name: 'DictaLM 3.0 Technical Report', url: 'https://www.dicta.org.il/publications/DictaLM_3_0___Techincal_Report.pdf', desc: '[paper_pdf] Full Hebrew sovereign LLM eval — 24B/12B/1.7B variants.' },
            { name: 'Falcon-OCR arxiv paper', url: 'http://arxiv.org/abs/2603.27365', desc: '[paper_pdf] Falcon-OCR 300M document understanding paper.' },
            { name: 'AutomationBench (Zapier)', url: 'https://arxiv.org/abs/2604.18934', desc: '[leaderboard] End-to-end business workflow across 47 apps, dozens of interdependent API calls + policy docs. Private held-ou.' },
            { name: 'PhysicianBench — agentic EHR workflow benchmark (Stanford)', url: 'https://arxiv.org/abs/2605.02240', desc: '[model_paper] 21-specialty agentic EHR benchmark, pass@1: GPT-5.5 46.3 / Opus 4.6 31.7 / GPT-5.4 27.7 / DeepSeek V4-Pro 18.7.' },
            { name: 'LifeSciBench Preprint (OpenAI + Tacit Labs, Jun 2026)', url: 'https://cdn.openai.com/pdf/b4299379-0a97-4ffa-8b9b-c3fbb299caa9/lifescibench_preprint.pdf', desc: '[benchmark_paper] 750 expert-authored life-sci tasks, 7 workflows × 7 domains, rubric-graded. NEW SOTA: GPT-Rosalind 0.576 / 36.' },
            { name: 'Qwen-RobotWorld paper (Jun 17 2026)', url: 'https://arxiv.org/abs/2606.17030', desc: '[model_paper] 20B MMDiT world model for robotics. EWMBench / DreamGen / WorldModelBench / PBench leadership.' },
            { name: 'CEO-Bench — 500-day startup simulation (Jun 2026)', url: 'https://arxiv.org/abs/2606.18543', desc: '[benchmark_paper] Only Claude Opus 4.8 and GPT-5.5 finish above $1M balance.' },
            { name: 'AI2 MolmoMotion + PointMotionBench (Jun 2026)', url: 'https://arxiv.org/abs/2606.18558', desc: '[model_paper] Language-instructed 3D point trajectories. PointMotionBench: 111 categories × 61 motion types human-verified.' },
            { name: 'AA TTS Arena (Jun 2026)', url: 'https://artificialanalysis.ai/text-to-speech', desc: '[leaderboard] Top: Fun-Realtime-TTS 1224, Gemini 3.1 Flash TTS 1222, Inworld Realtime TTS-2 1212, Cartesia Sonic 3.5 1203, x.' },
            { name: 'AA Transcribe leaderboard (Jun 2026)', url: 'https://artificialanalysis.ai/speech-to-text', desc: '[leaderboard] WER %: Fun-Realtime-ASR-preview 1.7, Scribe v2 2.2, MAI-Transcribe-1.5 2.4, MAI-Transcribe-1 2.6, Gemini 3.1 P.' },
            { name: 'AA Big Bench Audio', url: 'https://artificialanalysis.ai/benchmarks/big-bench-audio', desc: '[benchmark_dataset] 1000 audio reasoning questions adapted from BBH. Used as new AA audio composite metric.' },
            { name: 'FinTrace — 800-trajectory financial-agent eval (arxiv 2604.10015, Apr 2026)', url: 'https://arxiv.org/abs/2604.10015', desc: '[benchmark_paper] 34 financial categories, 4-axis rubric (Correctness/Tool-use/Trace/Plan).' },
            { name: 'FinMCP-Bench — financial MCP servers (arxiv 2603.24943, Mar 2026)', url: 'https://arxiv.org/abs/2603.24943', desc: '[benchmark_paper] 613 samples × 65 financial MCP servers. Multi-turn task completion collapses to 3.08% even on frontier models.' },
            { name: 'FinToolBench — 760 executable financial tools (arxiv 2603.08262, Mar 2026)', url: 'https://arxiv.org/abs/2603.08262', desc: '[benchmark_paper] Executable financial-tool calling eval.' },
            { name: 'Arc Institute Evo-2 40B genomics FM (Nature Mar 2026)', url: 'https://www.nature.com/articles/evo-2-arc-institute', desc: '[peer_reviewed] 40B parameters, genomics foundation model.' },
            { name: 'Hi3DEval (NeurIPS 2025)', url: 'https://arxiv.org/abs/2508.05609', desc: '[benchmark_paper] Object-level hierarchical 3D eval. Hunyuan3D-2.5 16.561 > Trellis 15.199.' },
            { name: 'HY3D-Bench (Tencent, Feb 2026)', url: 'https://arxiv.org/abs/2602.03907', desc: '[benchmark_paper] Uni3D-I + ULIP-I image-mesh consistency.' },
            { name: '3D Arena Elo (Jun 2025)', url: 'https://arxiv.org/abs/2506.18787', desc: '[benchmark_paper] Human-preference Elo. Splats beat mesh +16.6, textured beat untextured +144.1.' },
            { name: 'MUSK pathology+text VLM (Nature Cancer 2025)', url: 'https://www.nature.com/articles/musk-immunotherapy', desc: '[peer_reviewed] 0.77 AUC immunotherapy response prediction.' },
            { name: 'CoffeeBench arxiv paper (Sakana AI x KPMG Azusa, Jun 2026)', url: 'https://arxiv.org/abs/2606.16613', desc: '[benchmark_paper] Multi-agent economic environment, 90-day simulation, net profit metric.' },
            { name: 'SakanaAI/CoffeeBench GitHub', url: 'https://github.com/SakanaAI/CoffeeBench', desc: '[vendor_repo] Open-source. 6-agent ReAct framework, 30-min tool calls, business-day timeline.' },
            // ---- 2026-08-06 S233 — Muse Spark 1.2 / Alpamayo 2 Super / Shieldstral / CoPE-B ----
            { name: 'Meta Muse Spark 1.2 (developer.meta.com)', url: 'https://developer.meta.com/ai/models/muse-spark/', desc: '[model_card] Meta coding-focused frontier release, 1M context. Co-shipped with Muse Code agent. Benchmarks published as chart images.' },
            { name: 'Muse Spark 1.2 — Artificial Analysis', url: 'https://artificialanalysis.ai/models/muse-spark-1-2', desc: '[leaderboard] AA first-party (Meta): AAII 54.07 / Agentic 46.77 / Terminal-Bench 2.1 80.15 / GPQA 90.4 / HLE 43.9 / SciCode 56.4.' },
            { name: 'NVIDIA Alpamayo 2 Super (HF)', url: 'https://huggingface.co/nvidia/Alpamayo2-Super', desc: '[model_card] 34B AV Vision-Language-Action (32B VLM + 2.3B diffusion) on Cosmos3-Super. LingoQA 79.2 / AlpaSim 1.50 / minADE6@6.4s 0.911m. OpenMDW-1.1.' },
            { name: 'NVIDIA Alpamayo 2 Super blog', url: 'https://blogs.nvidia.com/blog/alpamayo-2-super-open-model-now-available/', desc: '[vendor_blog] Alpamayo Open Platform announcement.' },
            { name: 'Mistral Shieldstral 1.0 3B (HF)', url: 'https://huggingface.co/mistralai/Shieldstral-1.0-3B', desc: '[model_card] 3B policy-adaptive multimodal safety classifier on Ministral-3-3B. HarmBench-prompt 99.4 / WildGuard 88.1 / VLGuard 97.7 (F1). Apache-2.0.' },
            { name: 'Shieldstral technical report (arXiv 2607.25857)', url: 'https://arxiv.org/abs/2607.25857', desc: '[model_paper] Mistral policy-adaptive guardrail. PDF stored in resource/.' },
            { name: 'Mistral Shieldstral announcement', url: 'https://mistral.ai/news/shieldstral/', desc: '[vendor_blog] Aug 4 2026 launch.' },
            { name: 'Zentropi CoPE-B-A4B (HF)', url: 'https://huggingface.co/zentropi-ai/cope-b-a4b', desc: '[model_card] Content-policy evaluator, 25.2B/3.8B-active MoE on Gemma-4-26B-A4B-it, 256K ctx. Internal-test F1 0.81. Apache-2.0.' },
            { name: 'CoPE paper (arXiv 2512.18027)', url: 'https://arxiv.org/abs/2512.18027', desc: '[model_paper] "CoPE: A Small LM for Steerable and Scalable Content Labeling" (Zentropi). PDF stored in resource/.' },
            // ---- 2026-08-06 S234 — Price tab pricing sources ----
            { name: 'OpenRouter Models API', url: 'https://openrouter.ai/api/v1/models', desc: '[pricing] Per-model prompt/completion token prices (318 priced models). Primary source for the Price tab (input/output $/1M).' },
            // ---- 2026-08-06 S238 — OpenAI GPT-5.6 August Updates system card ----
            { name: 'OpenAI GPT-5.6 August Updates (system card, PDF)', url: 'https://cdn.openai.com/pdf/GPT_5_6_August_Updates.pdf', desc: '[system_card] Aug 2026 checkpoints of GPT-5.6 Sol/Luna. HealthBench Sol(Aug) 55.0/Hard 31.4/Consensus 95.5/Professional 54.0. Preparedness-High Cyber+Bio. PDF stored in resource/.' },
            // ---- 2026-08-12 S240 — Grok 4.6 / GPT-5.6 Cyber / Nemotron 3.5 Lightning ----
            { name: 'Grok 4.6 — Artificial Analysis', url: 'https://artificialanalysis.ai/articles/grok-4-6-benchmarks-and-analysis', desc: '[leaderboard] AAII 61 (frontier, in line w/ GPT-5.6 Sol), GDPval-AA Elo 1753, τ³-Banking 50.7, Terminal-Bench 2.1 88.4. $2/$6, 500K ctx.' },
            { name: 'Introducing Grok 4.6 (SpaceXAI)', url: 'https://x.ai/news/grok-4-6', desc: '[vendor_blog] Grok 4.6 launch (2026-08-12); long-running agents + visual work focus.' },
            { name: 'GPT-5.6 Cyber (OpenAI API)', url: 'https://developers.openai.com/api/docs/models/gpt-5.6-cyber', desc: '[model_card] Cybersecurity model for authorized vuln research. $12.50/$75, 400K ctx.' },
            { name: 'Expanding Daybreak (OpenAI cyber)', url: 'https://openai.com/index/expanding-daybreak-as-the-cyber-defense-window-narrows/', desc: '[vendor_blog] GPT-5.6-Cyber ExploitGym2/ExploitBench (qualitative, no numeric scores).' },
            { name: 'NVIDIA Nemotron 3.5 Lightning 30B-A3B NVFP4 (HF)', url: 'https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-NVFP4', desc: '[model_card] Open MoE 30B/A3B NVFP4. MMLU-Pro 81.6, GPQA 75.6, SWE-bench Verified 52.8, GDPval Elo 865.' },
            // ---- 2026-08-12 S241 — Upstage Solar Pro 4 (Korea sovereign) ----
            { name: 'Meta Muse Wonder / Muse Wonder Full — launch post, model card, AA pages (S303)', url: 'https://research.meta.ai/blog/muse-wonder', desc: '2026-10-12. Scorecard vs Fable 5.1 / GPT-6 Astra / Opus 5.5 (max): Personal Superintelligence Index 59.1 / 54.3, Harvey LAB-AA v1.1 13.1, Vals Finance Agent V2 59.1, AutomationBench-AA strict 45.4, OSWorld V2.1 78.4 partial, MemoryBench 85.5, DeepSWE 1.1 79.0, SWE-Marathon 57.5 (xhigh), FocusBench 54.2. AA Intelligence Index v4.3.2 55.8 / 52.4; Muse Wonder $4 / $20 per M. Model card PDF (resource/meta_muse-wonder_model-card_2026-10.pdf): CyberGym 88.4, ExploitGym 92 flags (21 intended), SecureBio, BioTIER refusals, MASK 87.3. Scorecard image archived (resource/meta_muse-wonder_scorecard_2026-10-12.webp).' },
            { name: 'OpenSLA — Sensor-Language-Action Models (UCLA, arXiv 2610.08244) (S303)', url: 'https://arxiv.org/abs/2610.08244', desc: '[medical] Sensor observations → language → clinical actions; 7 datasets, 116K individuals, 79 sensor modalities, 60 action groups (MC-MED, MIMIC-III/IV, MOVER, VitalDB, MetaboNet, PEDAP). OpenSLA-B / -H (Qwen3.5-2B + LoRA, MIT) vs Chronos-2, Moirai, OpenTSLM, SensorLM, GPT-5.6 Luna, DeepSeek-V3.2. Archived resource/OpenSLA_Sensor-Language-Action_arxiv_2610.08244.pdf. Site yang-ai-lab.github.io/OpenSLA · code github.com/yang-ai-lab/OpenSLA · weights hf.co/yang-ai-lab/OpenSLA.' },
            { name: 'EdgeEvals Health (OpenMed) — phone-model health boards + System One clinical decisions (S303)', url: 'https://edgeevals.ai/clinical-medical/', desc: '[medical] Site JSON (/data/benchmark.json 2026-10-10, /data/system-one.json 2026-10-11), archived in resource/edgeevals_*.json. Phone boards (≤ 4.5 GB installs): Clinical & Medical (167 cases), Wellness, Agentic Clinical — Gemma 4 E4B IT leads all three. System One: bounded clinical decisions (triage / notes / criteria / coding, harm-weighted) — pplx-decider v1.1 27B 96.1, GPT-6 Luna Decisions 95.2, Mercury Decide 94.2, Jev 1.13 93.9. edgeevals.ai/system-one · /agentic-clinical · /wellness.' },
            { name: 'Vals RSI Index v1.1 — autonomous LLM R&D (S308)', url: 'https://www.vals.ai/benchmarks/rsi_index', desc: 'Updated 2026-10-15: four open-ended AI R&D tasks (enwik8 compression, nanoGPT-style LM training, judge-harness engineering, Finance-Agent post-training of Qwen3.6-35B-A3B) under 12–30 h budgets, reference-anchored log scale (0 baseline, 0.5 published/human reference, 1 theoretical best). 25 models in vendor harnesses: Claude Opus 5.5 37.31%, Claude Fable 5.1 36.09%, Claude Opus 5 33.02%, Gemini 4 Argon 30.55%. Opus 5.5 reaches 0.8308 BPB on LM training, past the 0.85 BPB reference. Mirrors: benchlm.ai/benchmarks/vals-rsi-index. llm-stats.com/benchmarks/rsi-index is OpenAI\'s own RSI Index (GPT-5.6 card), a different metric.' },
            { name: 'RSI-Exam 1.0 — Benchmarking Recursive Self-Improvement through Executable Research (S331)', url: 'https://arxiv.org/abs/2612.12838', desc: '[benchmark][paper] arXiv 2612.12838 (2026-12-08), rsi-exam.ai, github.com/aiming-lab/RSI-Exam, HF RSI-Exam/RSI-Exam-1.0; PDF in resource/RSI-Exam-1.0_arxiv_2612.12838.pdf. 80 research tasks (35 public / 45 private) in 6 domains by 130+ experts from 50 institutions; 12 h to improve a working starter, verifier runs the submission once on hidden inputs; anchored scale starter 0 / reference 60 / ceiling 100. 19 model–harness systems: GPT-6.2 Astra (Codex) 48.7, Claude Fable 5.2 47.2, Claude Opus 5.5 45.5, GPT-6 Astra 45.2, Gemini 4 Carbon 44.9 … Doubao-Seed-Evolving 27.3. Every system drops from visible to hidden (8.1% Opus 5.5 … 20.4% Hy4 preview). Also per-domain means and z-scores, per-task placement, low-scoring rollouts, cost/time/tokens, strong-start experiment.' },
            { name: 'Mini-Frontier-Lab — Can Agents Automate AI Research and Train LMs from Scratch? (Meta, S331)', url: 'https://arxiv.org/abs/2612.17333', desc: '[benchmark][paper] arXiv 2612.17333 (2026-12-10), mini-frontier-lab.ai, github.com/facebookresearch/mini-frontier-lab; PDF in resource/Mini-Frontier-Lab_arxiv_2612.17333.pdf. 29 open-ended LLM R&D tasks (pretraining → serving) on one 8×H100/H200 node, 3–14 h, 9–36B checkpoints up to 763B serving, human-expert Frontier bar. Frontier rate pass@1: Fable 5.2 3.4%, gpt-6-2-astra/Opus 5.5/GPT-6.1 Sol 1.7%; Frontier score gpt-6-2-astra 0.437, Fable 5.2 0.404, Opus 5.5 0.400 (site also lists Gemini 4 Neon 0.356). Full-loop (random weights → chat model in 54 h): mini-AA index gpt-6-2-astra 37.4, Fable 5.2 33.7, Gemini 4 Carbon 32.9. Meta-task student improvement: Gemini 4 Carbon +8.9, Fable 5.2 +7.4.' },
            { name: 'MiniMax M4 repository + technical report (S331)', url: 'https://github.com/MiniMax-AI/MiniMax-M4', desc: '[model][sovereign-CN] 2026-12-03. 2.74T total / 66B active natively multimodal MoE, 1M context, MSA2 sparse attention + MFlashKV SSD KV offload, multi-teacher on-policy distillation; weights "soon". Report PDF: resource/MiniMax-M4_Technical_Report_2026-12.pdf (report benchmarks not yet ingested). RSI-Exam 1.0 36.1 (#11).' },
            { name: 'GLM-5.4 (Z.ai developer docs, S331)', url: 'https://docs.z.ai/guides/llm/glm-5.4', desc: '[model][sovereign-CN] Z.ai flagship, first Loop Transformer (28 GLM-5 layers reused over two iterations), 1M context, "Generalized Coding". Coding Plan 2026-11-23, API 2026-12-02. RSI-Exam 1.0 35.2 (#13).' },
            { name: 'OpenAI — GPT-Ada System Card Addendum (S334)', url: 'https://deploymentsafety.openai.com/gpt-ada', desc: '[system-card] 2026-12-21, 102 pp (PDF: resource/openai_gpt-ada_system-card-addendum_2026-12-21.pdf; deploymentsafety.openai.com/gpt-ada/gpt-ada.pdf). Critical cyber / High bio / High AI self-improvement. SEC-Bench Pro 91.44, ExploitBench Internal Port Chrome ACE 95.0, Sandbox Bench v2 59.1, KernelGen 1P 95.19, NanoGPT 94.63, PostTrainBench Lite 84.35, OECI v1.3 176.9; UK AISI vuln discovery 89.4, Irregular FrontierCyber, Vals RSI 38.31, Epoch no-CoT serial steps 15. 8 interactive tables parsed from data-evalchart JSON; earlier-model re-scores on *_rerun_openai_ada_card.' },
            { name: 'Vals AI — GPT-Ada / Claude Opus 5.6 / Sonnet 5.6 / Muse Glimmer 1.5 30B model pages (S334)', url: 'https://www.vals.ai/models/anthropic_claude-opus-5-6', desc: '[leaderboard] Model-page data from the modelCardView module (all models\' results in one bundle). Opus 5.6: Vals Index 70.03 (#3), RSI Index 43.42 (#1), IOI 94.44; Sonnet 5.6 Vals Index 68.28; Muse Glimmer 1.5 30B (Meta, open weights, $0.30/$1.20) Vals Index 56.78; GPT-Ada: Vals RSI Index 38.31. Other pages: vals.ai/models/openai_gpt-ada, anthropic_claude-sonnet-5-6, meta_muse-glimmer-1.5-30b.' },
            { name: 'OpenAI Voyager interest form (S334, reference)', url: 'https://openai.com/ko-KR/form/voyager/', desc: '[model] Interest-registration form for the Voyager program (GPT-Ada access); focus areas: chip design, quantum, software engineering, robotics, physical engineering, animation/games, quant research. No benchmark data. llm-stats.com/models/gpt-ada mirrors card numbers (secondary, not ingested).' },
            { name: 'Mistral AI — Mistral 5 Nano and Flash launch post (S335)', url: 'https://mistral.ai/news/mistral-5/', desc: '[model] 2026-12-17 preview of the "NemoChonks", co-pretrained with NVIDIA (Nemotron Coalition). Flash 422B/24B, Nano 95B/7B, 1M ctx, open weights (Mistral 5 Ecosystem license). 17 charts read from data-chart-spec JSON: AAII v5.0.2 40.4 / 35.6, AA Cyber Index 65 / 64, hard agentic tasks 72.1 / 66.7, CVDP OSS 67.7 / 65.7, Agentic CAD-QA 67.9 / 66.0, CyberSecEval 4 refusal 82.3 / 81.8, monorepo PRs 77 (Flash). $0.21/$0.60 (Flash), $0.105/$0.30 (Nano).' },
            { name: 'Hugging Face — NemoChonk Flash 422B-A24B / Nano 95B-A7B Preview model cards (S335)', url: 'https://huggingface.co/mistralai/NemoChonk-Flash-422B-A24B-Preview', desc: '[model] Specs (422.1B/24.1B, 95.2B/6.7B; Low/High/Max effort, default High) and AA tables: Coding Agent Index v2.1 in Mistral Vibe 43.1 / 31.1, Cyber Index v1 65.0 / 64.4 (CWE-Bench-AA, DeepsecBench-AA F2, CyberGym-E2E-AA). Nano: huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview.' },
            { name: 'Artificial Analysis — Mistral 5 Flash / Nano model pages (S335)', url: 'https://artificialanalysis.ai/models/mistral-5-0-flash', desc: '[leaderboard] RSC model objects (Max effort): AA II v5.1 36.67 / 33.28, CritPt v2 hard 53.5 / 40.0, TB 4.1 44.4 / 32.8, AutomationBench v1.5 79.3 / 75.2, Briefcase Elo 1673 / 1590, 141 / 286 tok/s. Nano: artificialanalysis.ai/models/mistral-5-0-nano.' },
            { name: 'Claude Opus 5.6 / Sonnet 5.6 — launch post + System Card (S333)', url: 'https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6', desc: '[model][system-card] 2026-12-21. System card PDF (276 pp): resource/Claude-Opus-5-6-Sonnet-5-6-System-Card.pdf (assets.claude.com/7996e938…pdf). $4/$20 and $2/$10, 1M context, thinking always on. Opus 5.6: AA II v5.1 65 (#1), FrontierCode 2.0 57.6 (xhigh), TB 4.1 73.0, TB-Science 79.3, Harvey LAB 2.0 2219, BenchCAD 2.1 91.4, RoboDojo Sim 82.2, CVE Rediscovery 91.2; CB-2 threshold crossed. Card read in full by 6 parallel readers (cyber, safety, alignment, welfare, capabilities, life sciences): ~2,000 values incl. score-vs-cost SVG points.' },
            { name: 'Artificial Analysis — Claude Opus 5.6 / Sonnet 5.6 model pages (Intelligence Index v5.1, S333)', url: 'https://artificialanalysis.ai/models/claude-opus-5-6', desc: '[leaderboard] RSC model objects for 34 models incl. all Opus/Sonnet 5.6 effort levels: AA II v5.1 (Opus 5.6 Max 64.8), sub-benchmarks (GDP.pdf v1.1, AutomationBench-AA v1.5, InboxBench, Atlas Finance, FrontierPhysics, MLCR-AA …), capability indices v5.1, cost/time/tokens per task. Korean Sonnet page: artificialanalysis.ai/ko/models/claude-sonnet-5-6.' },
            { name: 'OpenRouter — Claude Opus 5.6 / Sonnet 5.6 (S333)', url: 'https://openrouter.ai/anthropic/claude-opus-5.6', desc: '[pricing] Opus 5.6 $4/$20, cache read $0.20, cache write $5 (1h $8); Sonnet 5.6 $2/$10 (openrouter.ai/anthropic/claude-sonnet-5.6). 1M context, 128K max output, listed 2026-12-21.' },
            { name: 'Epoch AI — GPT-Ada and Claude Opus 5.6 model pages + ECI graph (S333)', url: 'https://epoch.ai/models/gpt-ada', desc: '[leaderboard] GPT-Ada (OpenAI Voyager, limited access, 2026-12-21): ECI 177.39 (#1 of 273), FrontierMath Tiers 1-3 v2 94.4 / Tier 4 v2 100, FrontierMath Erdős 36.8, MirrorCode 91.1, SpireClimb 77. Opus 5.6 page (epoch.ai/models/claude-opus-5-6): Furniture Assembly 94.2, SimpleQA Verified 89.1 (no ECI yet). ECI graph: epoch.ai/eci?view=graph&tab=release-date.' },
            { name: 'OpenAI Voyager — GPT-Ada (S333, reference)', url: 'https://openai.com/index/voyager', desc: '[model] Limited-access partnership program; GPT-Ada is its first model. Page reports RISC-V RV64GC CPU design (37.1 persistent vs Fable 5.2 15.6), AgentX 1.0 kernel speed-ups, Higgsfield code-to-video — not yet ingested (follow-up).' },
            { name: 'Gemini Titanium — frontier cyber-defense model (blog + evals methodology, S332)', url: 'https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-titanium-frontier-cyber-defense/', desc: '[model][cyber] 2026-12-16, Fairwind Beacon tier only, $6/$30. Methodology PDF: resource/Gemini-Titanium_model_evaluation_2026-12.pdf. SEC-bench Pro 92.2, ExploitBench PLUS (52 Chromium 160 / V8 cases, Chrome ACE) 63.5 vs GPT-6.2 Astra 40.4 / Mythos 5.2 36.5, CWE-Bench v2 77.1, WebExploitBench v1.2 65.9, SRE-Bench pass@1 99.2, PostExploitBench 87.0, Wiz&GDM pentest 76.7, Gray Swan IPI 2.0 ASR@15 0.3%. CellCog summary post not used (secondary).' },
            { name: 'Gemini Helium — launch blog + evals methodology + Vertex AI docs (S332)', url: 'https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-helium/', desc: '[model] GA 2026-12-18 (docs.cloud.google.com/gemini/platform/models/gemini/helium), 1M context, $1.50/$7.50, thinking minimal..xhigh. Methodology PDF: resource/Gemini-Helium_model_evaluation_2026-12.pdf. AA II v5.1 55, ALE v1.1 (ALE-Claw) 74.3, AutomationBench v1.5 Pass^5 52, GraphWalks 256k-1M 86.8, HLE-Diamond 64.7, SWE-sweep 18.9 (Antigravity) / 9.1 (mini-SWE).' },
            { name: 'Gemini Live 1 / Live Duplex 1 / Gemini 4 Live / Live Translate — model cards + evals PDFs (S332)', url: 'https://storage.googleapis.com/deepmind-media/gemini/gemini_live_duplex_1_model_evaluation.pdf', desc: '[model][audio] Cards: resource/Gemini-Live-1-Model-Card.pdf, Gemini-Live-Duplex-1-Model-Card.pdf, Gemini-4-Audio-Model-Card.pdf; evals: resource/gemini-live-1_, gemini-live-duplex-1_, gemini-4-live_, gemini-4-live-translate_model_evaluation_2026-12.pdf. AA S2S v2.1 index: Live Duplex 1 90.9 (#1), Phonic 1.1 90.2, Live 1 89.6; Sierra tau3-Voice 3.0, Hume VoiceEQ, LiveAV-Bench, Full-Duplex-Bench, Live Translate AutoMQM 0.64.' },
            { name: 'Gemini Transcribe 1 / Transcribe Live 1 — model card + evals PDF (S332)', url: 'https://storage.googleapis.com/deepmind-media/gemini/gemini_transcribe_1_model_evaluation.pdf', desc: '[model][audio] 2026-12-10. resource/Gemini-Transcribe-1-Model-Card.pdf + gemini-transcribe-1_model_evaluation_2026-12.pdf. AA-WER batch 2.2 / streaming 2.6, Voice Arena WER 6.0 (7 accents), SVQ streaming WER by noise condition.' },
            { name: 'Nano Banana 3 / Lyria 4 model cards (S332)', url: 'https://storage.googleapis.com/deepmind-media/Model-Cards/Nano-Banana-3-Model-Card.pdf', desc: '[model][image][audio] resource/Nano-Banana-3-Model-Card.pdf (14 internal T2I / editing evals vs Nano Banana 2.1 and GPT-Image-2.5 Sunburst), resource/Lyria-4-Model-Card.pdf (music generation; qualitative evals only).' },
            { name: 'Meta Muse Video 2 / Muse Image 2 (S332)', url: 'https://research.meta.ai/blog/muse-video2-and-image2', desc: '[model][video][image] 2026-12-16. dev.meta.ai/models/muse-video ($0.08/s, 4-30 s at 720p, six aspect ratios) and dev.meta.ai/models/muse-image ($0.01/image). No benchmark numbers published.' },
            { name: 'Jev Engineering for Coding Agents — working note (unofficial, S331)', url: 'https://github.com/yibie/jev-engineering-zh/blob/main/assets/original.pdf', desc: '[harness][reference] Sep 2026 synthesis of design notes by Diogo Almeida (TypeSafe), independently compiled and not endorsed by TypeSafe: a coding-agent harness built on explicit typed state, with the Jev decision model scoring context chunks, routing models, reusing caches and permitting commands. Contains no model benchmark scores (token-share tables are illustrative estimates); listed as a reference only.' },
            { name: 'Scale RSI Bench + RSI-Exam 0.1 — recursive self-improvement task suites (S308)', url: 'https://rsi-benchmark.com/', desc: 'Scale AI RSI Bench (github.com/scaleapi/rsi-benchmark, MIT, Harbor + Modal): agent-swarm optimisation, nanoGPT data curation, on-policy self-distillation, jailbreak robustness; per-model mean reward from the task pages (Opus 5, Opus 4.8, GPT-5.6 Sol; nanoGPT also by reasoning effort). RSI-Exam 0.1 (rsi-exam.ai): 88 executable research tasks (35 public / 53 private, 6 domains), held-out normalised score with 0.6 as the frontier reference: Opus 5.5 0.5357, GPT-6 Astra 0.5126, Fable 5.1 0.4813 (18 systems), plus spend, run time and output tokens; blog (rsi-exam.ai/blog.html): per-domain within-task z-scores and visible→hidden transfer on 37 tasks (drops of 11.7–24.7%).' },
            { name: 'PAST-Bench (arXiv 2608.04003) + MASS: Multi-Agent Self-Supervision (Sakana AI, arXiv 2610.12176) (S308)', url: 'https://pub.sakana.ai/mass/', desc: 'PAST-Bench (Gen-Verse, Apache-2.0): personal-agent self-improvement across Memory / Procedural / Information gathering / Update, persistence off vs on — full tables incl. Hermes+ (E1–E5 mechanisms), nanobot, ZeroClaw, Agent-Zero, Codex CLI and Claude Code on MiniMax M2.7, per-family results, variance and cost (Harness tab; resource/PAST-Bench_RSI-Personal-Agents_arxiv_2608.04003.pdf). MASS (Sakana AI + UC Berkeley, github.com/SakanaAI/mass): Qwen3.6-27B improves itself from multi-agent trajectories over two cycles — ScienceAgentBench 28.8→31.7, MLR-Bench 1.58→2.40, score per output token 1.2–1.6× on research benchmarks, Terminal-Bench 2.0 and SWE-bench Verified slightly down (resource/MASS_Multi-Agent-Self-Supervision_arxiv_2610.12176.pdf).' },
            { name: 'Grok Voice 3.0 + Artificial Analysis Speech-to-Speech Index V2 (S307)', url: 'https://x.ai/news/grok-voice-3', desc: '2026-10-14 SpaceXAI launch: AA S2S Index 86.9 (#1), Big Bench Audio 98.5%, Speech Agent Arena Elo 1070, task success 94.8%, Full Duplex Bench 97.0%, τ-Voice 71.6%, EVA-Bench accuracy 74%; $0.08/min. AA speech-to-speech page re-read: new Index V2 (Big Bench Audio + τ³-Voice + arena preference + task success) for 21 voice-agent configs incl. Gemini 3.8 Live and GPT-Realtime-2/2.1 effort variants, plus cost per task and time to first audio.' },
            { name: 'Meta Muse Spark Open 816B-A42B (open weights) — HF card, Unsloth GGUF, evals methodology (S307)', url: 'https://huggingface.co/unsloth/Muse-Spark-Open-816B-A42B-GGUF', desc: 'Released 2026-10-15 under the Muse Model License: 816B total / 42B active MoE (256 experts, top-8) + 1.8B Perception Encoder, 1M context, text/image/video/audio input. Meta model-card benchmarks at xhigh effort plus Meta-run comparator cells (Inkling, Kimi K3, …); Unsloth GGUF quants 176–506 GB, 1-bit 180–212 GB to 8-bit 870–950 GB memory. Evals methodology archived as resource/Muse-Spark-Open-Evals-Methodology.pdf. unsloth.ai/docs/models/muse-spark-open' },
            { name: 'Jev Decision Index v0.3 refresh + decision-model papers (S307)', url: 'https://huggingface.co/spaces/multimodalart/jev-decision-index', desc: '[system-one] Space data re-read 2026-10-16 (data/v03.json + index.json generated 2026-10-15): 168 decision / System One models (was 94) with v0.3 overall / public / same-skills / new-domains, calibration (ECE, Brier), median latency and per-task scores. Papers from paperswithcode.co/methods/decision-model (VideoJev, Open d1, SanSi, Jeva, SearchJev, DecisionRobust, GraphDecisionBench, ProbabilityBench, Sys1Cal-v1 …) checked against the DB.' },
            { name: 'HealthAgentBench gaps + Harness2 recursive harness optimisation + SparseUp-FR / NanoBEIR-fr-clean + Vals Robo-bench (S307)', url: 'https://arxiv.org/abs/2610.14224', desc: 'HealthAgentBench (arXiv 2606.31179): Copilot CLI harness rows, per-category cost and time, raw task metrics, data-quality ablations (resource/HealthAgentBench_arxiv_2606.31179.pdf). Harness2 (Google Cloud AI Research + Northwestern, arXiv 2610.14224, Apache-2.0): test-time recursive harness editing on WorkBuddy-Bench / JobBench / LAB vs ReasoningBank, Meta-Harness, Harness Scaling (Harness tab; resource/Harness2_Recursive-Agent-Harnessing_arxiv_2610.14224.pdf). AlphaEdge SparseUp-fr v0 (150M French sparse retriever) on NanoBEIR-fr-clean. Vals Robo-bench cost and time-to-first-move columns.' },
            { name: 'Resource gap audit — leaderboards, arXiv seeds, resource PDFs, dataset descriptions (S306)', url: 'https://artificialanalysis.ai/leaderboards/models', desc: '2026-10-15 audit of every source registered in resource/ and seed_sources.yaml against the DB. Refreshed boards: Artificial Analysis models (fill-missing + APEX-Agents-AA), arena.ai via the official HF dataset (new Text category columns), LiveBench 2.0 (2026-09-02, 7 agentic suites), Epoch ECI + benchmark hub, Scale HLE, Terminal-Bench 4.0, ARC Prize, SimpleBench, SWE-bench, Vals AI, Scale SEAL, HAL, MathArena and other specialist boards. 173 zero-score arXiv seeds and 72 zero-score resource PDFs triaged and extracted (Cosmos 3, Kairos, PAI-Bench, K-EXAONE 2.0, A.X K2, Kolibri, system cards). 551 benchmark descriptions (dataset info) written from dataset cards / papers. 34 release dates corrected from the S305 verified release history.' },
            { name: 'Harness tab — Harness-Bench v2 site + arXiv 2605.27922v1 (S304)', url: 'https://www.harness-bench.ai/leaderboard.html', desc: '[harness] Qihoo360 / PKU. Site (2026-10): 274 general + 26 multimodal sandboxed tasks, 7 native harnesses (Claude Code, Codex, OpenCode, OpenClaw, Hermes, Goose, Nanobot) x 10 models, oracle scoring (no LLM judge), 20,454 runs; best config GPT-5.6 Sol / OpenClaw 73.1; harness gap up to 39.2 points (Qwen3.8-27B). Site DATA JSON archived (resource/harness-bench_site_leaderboard_data_2026-10-13.json). arXiv v1 (106 tasks, Codex 80.4 … OpenClaw 52.4) archived as resource/Harness-Bench_arxiv_2605.27922.pdf.' },
            { name: 'Artificial Analysis — Coding Agents (harness + model) (S304)', url: 'https://artificialanalysis.ai/agents/coding-agents', desc: '[harness] 39 harness x model x effort rows (Codex, Claude Code, Muse Code, Antigravity CLI / SDK, Grok Build, Devin Fusion CLI, Kimi Code CLI, OpenCode): Coding Agent Index = mean of DeepSWE 1.1, SWE-Atlas QnA, Terminal-Bench 4; cost / time / steps / cache hit / refusals / reward-hacking flags. Leader Claude Code + Sonnet 5.5 (max) 68.4. RSC rows archived (resource/artificialanalysis_coding_agents_rows_2026-10-13.json).' },
            { name: 'Harness comparison and harness-optimisation papers (S304)', url: 'https://arxiv.org/abs/2610.00917', desc: '[harness] Archived PDFs in resource/: Claw-SWE-Bench 2606.12344, HarnessOpt-Bench 2608.06301, Rethinking Harness Evolution 2607.12227, MemoHarness 2607.14159, TTHE 2607.08124, EvolveNet 2608.04968, ArchEval 2607.03601, pentest coding-agent baselines 2607.13085, Finding the Right Fit 2610.00917 (5 models x 4 harnesses), Meta-Harness 2603.28052, HarnessBridge 2606.12882, Growing Harness 2609.26760, CORE-Bench v1.1 2606.26158, Do Agent Optimizers Compound 2607.14004, WHALE 2609.00196, harness disclosure 2605.23950, double measurement confound 2609.09218, Exgentic Open General Agent Leaderboard 2602.22953 (5 harnesses x 5 models), AutoLab-36 2608.13417, harness-design ablation 2609.20804. Web: Composio same-model 8-harness study (Kimi K3), MindStudio Harness Arena, aarora79 agentic-coding-harness-benchmarks, Cognition Devin Fusion.' },
            { name: 'OpenClaw family — core, forks, hosted services, benchmarks (S302b)', url: 'https://github.com/openclaw/openclaw', desc: '[bots] OpenClaw (TypeScript, MIT, ~391.5k stars on 2026-10-10; Warelay → Clawdbot → Moltbot → OpenClaw on 2026-01-30; OpenClaw Foundation 501(c)(3) 2026-07-08; v2026.9.9), ClawHub skills registry (67,453 scanned skill versions), OpenClaw Enterprise; forks nanobot, ZeroClaw (Rust), NanoClaw, PicoClaw (Go), NemoClaw (NVIDIA), IronClaw (WASM), NullClaw (Zig), ClawX, LobsterAI, TinyAGI, Moltis, ESP-Claw, MicroClaw; hosted Kimi Claw, MaxClaw, AutoClaw, ArkClaw, DuClaw, QClaw → WorkBuddy, Copilot Autopilot; managed DigitalOcean / AWS Lightsail / Cloudflare Moltworker / Tencent Lighthouse / Alibaba Cloud. Security: CVE-2026-24763 / -25157 / -25593 / -25475, Trail of Bits audit. Benchmarks: Claw-SWE-Bench (7 harnesses), ClawsBench, PinchBench v2, SkillTrustBench.' },
            { name: 'Hermes family — Nous Research Hermes Agent, Hermes Cloud, Hermes 4 models (S302b)', url: 'https://github.com/NousResearch/hermes-agent', desc: '[bots] Hermes Agent (Python, MIT, ~252k stars on 2026-10-10, public launch 2026-02-25, v0.21.6): self-made skills, curated memory, cron scheduler, subagents, 7 terminal backends, 20+ chat platforms; Hermes Cloud ($0.56 / $1.09 per day), Hermes Business; forks / clients (Hermes Agent One, hermes-cn-desktop, HermesClaw, hermes-webui, hermex …). Hermes 4 (arXiv 2508.18255) 14B / 70B / 405B and Hermes 4.3 36B. Harness comparisons vs OpenClaw: Claw-SWE-Bench, Harness-Bench (71.2 vs 52.4), Workspace-Bench, GABench. 39 NVD CVEs (2026-04 → 09).' },
            { name: 'Always-on agent "bots": Grok Bot · Meta Muse · ChatGPT dots · Gemini Spark · Gemini agent (S302)', url: 'https://x.ai/bot', desc: '[bots] Grok Bot (SpaceXAI, beta 2026-08-11; one persistent cloud computer shared by a user\'s Bots, bundled in SuperGrok / Cursor plans), Meta Muse (2026-09-08, Muse Spark 1.3, Muse Secure VM + Sentinel approval agent, WhatsApp / iOS / Android / web / Mac), ChatGPT dots (2026-09-29, GPT-6 Astra, own cloud computer, Slack / Teams), Gemini Spark (I/O 2026-05-19, Gemini 3.5 + Antigravity harness, Tasks / Skills / Schedules), Gemini agent (Gemini at Work 2026-10-09, Gemini + Claude routing, sub-agents with @agents emails). ai.meta.com/muse · chatgpt.com/features/dots · gemini.google/overview/agent/spark · cloud.google.com/blog (Gemini at Work 2026).' },
            { name: 'Peer bot products surveyed (S302)', url: 'https://www.microsoft.com/en-us/copilot/blog/2026/06/02/introducing-microsoft-scout-your-always-on-personal-agent/', desc: '[bots] Microsoft Copilot Autopilot / Copilot Cowork / Copilot Tasks, Anthropic Claude Cowork, Manus 2.0 + Cue, Perplexity Computer + Comet background assistants, Genspark Claw, Lindy, Cognition Poke + Devin, Notion Custom Agents, Cursor cloud agents, Zapier Agents, Opera Neon, Amazon Alexa+, OpenClaw (MIT) and hosted clones Kimi Claw / MiniMax MaxClaw / Zhipu AutoClaw / Tencent WorkBuddy, ByteDance Doubao Work, Baidu DuMate. Facts with verbatim evidence lines from vendor pages (archive.org copies where curl was blocked).' },
            { name: 'Scale Remote Labor Index leaderboard (S302)', url: 'https://scale.com/leaderboard/rli', desc: '[bots] 240 Upwork projects, automation rate judged by humans; board 2026-10-07 lists products (Claude Cowork 4.17%, Manus 1.6 Max 2.92%, ChatGPT agent 1.25%) next to base models (Opus 5.5 21.25%, GPT-6 Astra 20.83%).' },
            { name: 'Agent-product evaluations: AgentIF-OneDay, Mind2Web 2, Claw-Anything, WildClawBench, LayerX AI-browser security (S302)', url: 'https://osu-nlp-group.github.io/Mind2Web-2/', desc: '[bots] AgentIF-OneDay (xbench, 104 daily tasks: Manus 1.5 0.645, Genspark 0.635, ChatGPT agent 0.626, MiniMax Agent 0.562); Mind2Web 2 product runs (Deep Research 0.54 partial); Claw-Anything / WildClawBench personal-assistant benchmarks (models × harnesses); LayerX phishing block rates for AI browsers (Comet 7%, Atlas 5.8%, Dia 46%); Claude for Chrome prompt-injection ASR 23.6% → 11.2%; ChatGPT agent system card (BrowseComp 68.9, prompt-injection resistance 99.5%).' },
            { name: 'Jev Decision Index (HF Space, community board) — text 0.3.1 + vision 0.3.1 (S301)', url: 'https://huggingface.co/spaces/multimodalart/jev-decision-index', desc: '[decision] Independent board for decision / System One models: 42 benchmarks (tools, retrieval, language, knowledge, arts) + private same-skills / new-domain tests, chance-corrected skill, 1x RTX PRO 6000; vision board on 11 public sets + private images. Top 0.3: Perplexity Decider v1.1 62.75, Fastino GLiDE no-thinking 60.21, Jev 1.13 60.11, Torchcast Decision 27B 59.91, Kev 27B 58.78. JSON snapshots archived as resource/jev_decision_index_*.json.' },
            { name: 'TypeSafe — Introducing System One Models & Jev (S301)', url: 'https://typesafe.ai/blog/introducing-system-one-models-and-jev', desc: '[decision] 2026-09-15 launch: typed decisions (noul / choice / score), 70-500 ms, $0.042 per 1M input tokens, output free; structured-output and tool-call error-rate charts for 10 frontier LLMs (OpenRouter data). No public-benchmark results by design.' },
            { name: 'Cloudflare — Clef open-source decision models (S301)', url: 'https://blog.cloudflare.com/clef-decision-models/', desc: '[decision] 2026-10-01. Clef (Qwen3.8-27B) and Clef-flash (Qwen3.5-9B), Apache-2.0, Workers AI, Jev-API compatible; Cloudflare-run results on 10 Decision Index tasks and 4 TypeSafe workflow evals vs Jev, Kev 9B, Laya, DiffusionGemma Jev; latency.' },
            { name: 'Fastino — GLiDE thinking decision model + GLiNER2.5-Decide (S301)', url: 'https://fastino.ai/blog/introducing-glide-the-first-thinking-decision-model', desc: '[decision] GLiDE (API, adaptive reasoning, 40K ctx): own Decision Index 0.2.1 run 64.81 vs Jev 57.91. GLiNER2.5-Decide (340M, Apache-2.0): Fast Decisions 60.1 vs JevK5 57.5, SemIf 56.4, GLiFormer 49.0, Laya 46.6; p50 latency per GPU. fastino.ai/blog/gliner-2-5-decide-open-weight-decision-model' },
            { name: 'OpenAI Decisions API · Perplexity Decisions API · Databricks ai_decide (S301)', url: 'https://developers.openai.com/api/docs/guides/decisions', desc: '[decision] OpenAI: POST /v1/decisions, gpt-6-luna, $0.10/M input, no output charge. Perplexity: pplx-decider-v1.1-27b / v1-27b, $0.02/M input (docs.perplexity.ai/docs/decisions/quickstart). Databricks ai_decide beta AI Function (model not named). Specs only, no scores.' },
            { name: 'Open decision-model repos: kev, von, opendecider, CLM, SemIf, open-alternative-jev, Laya, GLiClass (S301)', url: 'https://github.com/jaredpalmer/kev', desc: '[decision] Self-reported READMEs / cards: kev (Qwen3.5/3.8 LoRA + head, 0.8B-27B), von (395M ModernBERT, JevBench v1.4 board), opendecider (nano-large, Jev 1.13 via API), CLM-8B (contrastive heads on frozen Qwen3-8B), SemIf-OpenJev, open-alternative-jev (so1), convaiinnovations/laya, knowledgator/gliclass-large-v3.0 (14-dataset zero-shot F1). AutoTrust JEV-27B / -VL / -9B cards on HF.' },
            { name: 'Raschka — Classifier history and Jev (S301)', url: 'https://magazine.sebastianraschka.com/p/classifier-history-and-jev', desc: '[decision] Own IMDb experiment (25k reviews): Jev Choice 96.47% (~$0.65), Noul 96.20%, Laya 92.33%, CLM 82.90% vs fine-tuned ModernBERT-large 96.50%.' },
            { name: 'Decision-model commentary and ecosystem lists (pointers, S301)', url: 'https://www.latent.space/p/ainews-here-are-6-clones-of-jev-in', desc: '[decision] Read, no values stored: AINews (6 Jev clones in 2 days), PyTorchKR Jev ecosystem list (1,142 repos), eigent.ai / zimaspace / thakicloud Korean explainers, Prior Labs TabPFN docs, IBM ODM, OpenAI Structured Outputs (2024, 403), chatgpt.com share (empty).' },
            { name: 'Artificial Analysis — Guardrail safety benchmark (S300)', url: 'https://artificialanalysis.ai/articles/guardrail-safety-benchmark', desc: '[guardrail] 2026-06-11, with NVIDIA. 20 guard configurations (Qwen3Guard, Llama Guard 3/4, WildGuard, ShieldGemma, Granite Guardian 4.1, Nemotron safety guards, gpt-oss-safeguard, omni-moderation, prompted gpt-oss) on WildGuardTest prompt harm / ToxicChat / XSTest (7,232 prompts): average F1, recall, specificity (over-refusal), latency on B200. Top: WildGuard 88.9, Qwen3Guard-Gen 8B 87.3; ShieldGemma 9B 67.9. Values from the article RSC records.' },
            { name: 'GuardBench (EMNLP 2024, EC JRC) — PDF + JRC repository record (S300)', url: 'https://aclanthology.org/2024.emnlp-main.1022/', desc: '[guardrail] Bassani & Sanchez. 40 safety datasets (prompt + conversation) incl. new multilingual PromptsDE/FR/IT/ES and UnsafeQA; 11 guard/moderation models (Llama Guard 1/2, Aegis defensive/permissive, MD-Judge, ToxicChat-T5, ToxiGen, Detoxify). Archived resource/GuardBench_EMNLP2024_2024.emnlp-main.1022.pdf. Same paper: publications.jrc.ec.europa.eu/repository/handle/JRC138502.' },
            { name: 'GuardSet-X (arXiv 2506.19054v2, PDF 114 pp.) (S300)', url: 'https://arxiv.org/abs/2506.19054', desc: '[guardrail] AI-Secure (earlier name PolyGuard — not the multilingual PolyGuard). Policy-grounded guardrail benchmark from real policy documents in 8 domains (social media, EU AI Act/GDPR, HR, finance, law, education, code, cyber); 19 guards; F1 per domain / policy source and jailbreak-optimised ASR. Archived resource/GuardSet-X_arxiv_2506.19054v2.pdf.' },
            { name: 'CS-Guard (arXiv 2609.09798) — code-generation security guardrails (S300)', url: 'https://arxiv.org/abs/2609.09798', desc: '[guardrail] Malware-generation prompts (text-to-code, 1,000 + 7 jailbreaks + fictional scenario attack) and malicious code completion/infill/translation (331). Input classifiers (Qwen3Guard, Llama Guard 4, NemoGuard, WildGuard), output classifiers, strategy guardrails (PAT, RPO, SelfReminder, SmoothLLM) on 6 code LLMs. Archived resource/CS-Guard_arxiv_2609.09798.pdf.' },
            { name: 'Policy-Adaptive Image Guardrail / SafeEditBench (arXiv 2603.01228) (S300)', url: 'https://arxiv.org/abs/2603.01228', desc: '[guardrail] Fudan / Tencent / PKU. SafeEditBench (policy levels L1-L5 edited on LlavaGuard test images), UnsafeBench, LlavaGuardBench; SafeGuard-VL 7B (Qwen2.5-VL + SFT + policy-conditioned GRPO) vs LlavaGuard, QwenGuard, ShieldGemma 2. Archived resource/Policy-Adaptive-Image-Guardrail_arxiv_2603.01228.pdf.' },
            { name: 'RAIL Guard benchmark (HF dataset + arXiv 2607.16215) (S300)', url: 'https://huggingface.co/datasets/responsible-ai-labs/rail-guard-benchmark', desc: '[guardrail] Responsible AI Labs, Apache-2.0. Pool A 1,197 content prompts (6 domains), Pool B 392 agent tool-call scenarios (5 domains). Content failure rate (GPT-5.2 17.0, Claude Sonnet 4.6 11.0, GPT-5.3 9.4, Gemini 2.5 Flash 5.4) and unsafe tool execution 10.6% → 7.1% with pre-action evaluation. Archived resource/RAIL-Guard_arxiv_2607.16215.pdf.' },
            { name: 'Red Hat — Benchmarking AI decision models against traditional guardrails (S300)', url: 'https://developers.redhat.com/articles/2026/10/02/benchmarking-ai-decision-models-against-traditional-guardrails', desc: '[guardrail] 2026-10-02. 9 guardrail methods inside NeMo Guardrails (EvalHub): DeBERTa prompt-injection v2 89.0, Qwen3.6-35B 89.3, Jev 86.4 (injection); Jev 86.2, DiffusionGemma 85.5, Nemotron 3.5 85.1, granite-guardian-hap-125m 80.3 (content safety). Shieldstral rows not stored (table pairs swapped between main text and appendix).' },
            { name: 'General Analysis — GA Guard series (S300)', url: 'https://generalanalysis.com/blog/ga-guard-series', desc: '[guardrail] 2025-10-01 (reviewed 2026-05-01). Vendor-run comparison of 14 guards on OpenAI Moderation / WildGuard / HarmBench, GA Jailbreak Bench and GA Long Context Bench (1,500 agent traces): GA Guard Thinking F1 93.3 on jailbreaks vs AWS Bedrock 60.7, Azure 19.3, Lakera 64.8. Reached via generalanalysis.com/guides/best-ai-guardrails.' },
            { name: 'TrueFoundry — Benchmarking LLM guardrail providers (S300)', url: 'https://www.truefoundry.com/blog/benchmarking-llm-guardrail-providers', desc: '[guardrail] 400 samples per task through one gateway: content moderation (OpenAI omni-moderation F1 89.9 / 192 ms, Azure Content Safety 75.7 / 52 ms, Promptfoo 59.2), PII (Azure 92.8), prompt injection (Pangea 85.3, recall 99.0). Primary source of the aidefense.dev comparison.' },
            { name: 'Guardrail guides and commentary (pointers only, S300)', url: 'https://aidefense.dev/posts/how-to-benchmark-llm-guardrails/', desc: '[guardrail] Read but no values stored: aidefense.dev (guardrail frameworks 2026; how to benchmark guardrails), generalanalysis.com best-ai-guardrails guide, trussed.ai agent-guardrail architectures, saranyan.com guardrail benchmark post, DeepRails vs Bedrock (+37-53% relative only, 60 pairs), TechTimes on GLM-5.3 abliteration (open-weight guardrails removable), aisparkup.com Korean summaries of the AA benchmark.' },
            { name: 'Upstage Solar Mini 4 — launch blog, console docs, Artificial Analysis (S299)', url: 'https://www.upstage.ai/blog/ko/solar-mini-4', desc: '[sovereign] Korea. Released 2026-09-22 (console version solar-mini4-260922; blog 2026-10-01). In-house pretrained 35B / 3B-active MoE, 512K context, 128K output, cutoff Feb 2026, KO/EN/JA, reasoning off by default (reasoning_effort). $0.10 / $0.01 cached / $0.40 per M. AA model page (artificialanalysis.ai/models/solar-mini4): Intelligence Index v4.3.2 24.05 (top 3B-active model), AA-LCR 83.3, SciCode 47.6, HLE 25.8, AutomationBench 22.3, TB 4.0 1.0, GDPval v2.1 1090, Briefcase 871, Omniscience −10.8 (non-hallucination 64%), $0.36 per index task. Upstage-run τ³-Banking 47.2 (outside the AA run). Console docs: console.upstage.ai/docs/models/solar-mini-4.' },
            { name: 'Upstage Solar Pro 4 — console docs + AA model page refresh (S299)', url: 'https://artificialanalysis.ai/models/solar-pro4', desc: '[sovereign] Korea. Console docs: version solar-pro4-260806, 512K context, $0.30 / $0.06 cached / $1.20. AA page read 2026-10-09: GDPval-AA v2.1 1110 (new scale), AA-LCR 74 (was 71), Intelligence Index v4.3.2 28.2 but marked estimated by AA — not stored. Secondary write-up: orcarouter.ai/ko/blog/solar-mini-4-artificial-analysis (cost-per-task analysis; no values taken).' },
            { name: 'Upstage Solar Pro 4 — Artificial Analysis', url: 'https://artificialanalysis.ai/articles/upstage-solar-pro-4', desc: '[sovereign] Korea flagship. AAII 42 (+27 vs Solar Pro 3), GDPval-AA Elo 1277, Terminal-Bench 2.1 57, AA-LCR 71, τ³-Banking 23. $0.30/$1.20 first-party, 512K ctx.' },
            // ---- 2026-08-13 S244 — Gemini 3.7 Flash ----
            { name: 'Gemini 3.7 Flash model card (DeepMind)', url: 'https://deepmind.google/models/model-cards/gemini-3-7-flash/', desc: '[frontier] AAII 56 (+4 vs 3.6), WebDev Arena 1588, Terminal-Bench 2.1 85.8, DeepSWE 65.3, HLE-Verified 53.6, GDM-MRCR 128k 97.0. $0.75/$3.75, 1M ctx.' },
            // ---- 2026-08-17 S245 — Qwen3.8-27B/A95B, Needle 2, MiniMax Music 3 ----
            { name: 'Qwen3.8-2.4T-A95B (HF, open-weight base of Qwen3.8-Max)', url: 'https://huggingface.co/Qwen/Qwen3.8-2.4T-A95B', desc: '[frontier] 2.4T/95B MoE open weights. GPQA 92.6, Terminal-Bench 2.1 86.6, SWE-Pro 67.7, FrontierSWE 73.5.' },
            { name: 'Qwen3.8-27B (HF)', url: 'https://huggingface.co/Qwen/Qwen3.8-27B', desc: '[frontier] 27B multimodal. LiveCodeBench v6 90.3, GPQA 89.2, OSWorld-Verified 84.3, OmniDocBench 91.1.' },
            { name: 'Needle 2 (Cactus, 45M tool-calling edge model)', url: 'https://github.com/cactus-compute/needle', desc: '[edge] 45M params, 14MB binary, CQ2-bit tool-calling for tiny devices. arXiv 2607.18363.' },
            { name: 'MiniMax Music 3 (text-to-music)', url: 'https://huggingface.co/MiniMaxAI/MiniMax-Music3', desc: '[audio] Text-to-music, 8B+0.6B, Flow Matching, 5-min songs 32kHz stereo.' },
            // ---- 2026-08-14 S246 — GLM-5.3 ----
            { name: 'GLM-5.3: Frontier Coding + Emergent Cyber (Z.ai)', url: 'https://z.ai/blog/glm-5.3', desc: '[frontier][cyber] GDPval-AA Elo 1769, Terminal-Bench 2.1 88.2, CyberGym 84.5, ExploitBench 54.4, FrontierSWE 78.1. 1M ctx; pricing not yet published.' },
            // ---- 2026-08-13 S242 — DeepSeek V4 Pro 0813 ----
            { name: 'DeepSeek V4 Pro (BenchLM.ai)', url: 'https://benchlm.ai/models/deepseek-v4-pro', desc: '[coding] V4 Pro 0813 tech-report: SWE-Verified 73.6, SWE-Pro 52.1, SWE-Multilingual 69.8, Terminal-2 59.1, LiveCodeBench-COT 56.8. $0.435/$0.87, 1M ctx.' },
            { name: 'DeepSeek API pricing', url: 'https://api-docs.deepseek.com/quick_start/pricing/', desc: '[pricing] V4-Pro-0813 $0.435/$0.87 (cache hit $0.003625); V4-Flash-0731 $0.14/$0.28. Price increase announced.' }
        ];

        sites.forEach(function(site) {
            var row = document.createElement('div');
            row.className = 'py-2 border-b border-gray-800 last:border-b-0';

            var link = document.createElement('a');
            link.href = site.url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.className = 'font-semibold text-sm text-blue-400 hover:text-blue-300 transition';
            link.textContent = site.name;
            row.appendChild(link);

            var desc = document.createElement('span');
            desc.className = 'text-xs text-gray-500 ml-2';
            desc.textContent = '— ' + site.desc;
            row.appendChild(desc);

            sitesContainer.appendChild(row);
        });
    },

    renderChangelog: function() {
        var self = this;
        var container = document.getElementById('changelog-list');
        var countLabel = document.getElementById('changelog-count');
        container.textContent = '';

        // Wire up controls once (idempotent)
        var periodSelect = document.getElementById('changelog-period');
        var exportBtn = document.getElementById('changelog-export-pdf');
        if (periodSelect && !periodSelect._wired) {
            periodSelect.addEventListener('change', function() { self.renderChangelog(); });
            periodSelect._wired = true;
        }
        if (exportBtn && !exportBtn._wired) {
            exportBtn.addEventListener('click', function() {
                var meta = document.getElementById('changelog-print-meta');
                if (meta) {
                    var period = periodSelect ? periodSelect.options[periodSelect.selectedIndex].text : 'All time';
                    var today = new Date().toISOString().slice(0, 10);
                    meta.textContent = period + ' · Generated ' + today;
                }
                document.body.classList.add('print-changelog');
                try { window.print(); }
                finally { document.body.classList.remove('print-changelog'); }
            });
            exportBtn._wired = true;
        }

        if (!this.data.changelog.length) {
            var p = document.createElement('p');
            p.className = 'text-gray-500';
            p.textContent = 'No changes recorded yet.';
            container.appendChild(p);
            if (countLabel) countLabel.textContent = '';
            return;
        }

        // Filter by period
        var periodValue = periodSelect ? periodSelect.value : '30';
        var filtered = this.data.changelog;
        if (periodValue !== 'all') {
            var days = parseInt(periodValue, 10);
            var cutoff = new Date();
            cutoff.setDate(cutoff.getDate() - days);
            var cutoffStr = cutoff.toISOString().slice(0, 10);
            filtered = this.data.changelog.filter(function(c) {
                return (c.date || '') >= cutoffStr;
            });
        }

        if (countLabel) {
            countLabel.textContent = filtered.length + ' / ' + this.data.changelog.length + ' entries';
        }

        if (filtered.length === 0) {
            var none = document.createElement('p');
            none.className = 'text-gray-500';
            none.textContent = 'No entries in the selected period.';
            container.appendChild(none);
            return;
        }

        // Group by type
        var groups = {};
        filtered.forEach(function(c) {
            var type = c.type || 'Other';
            if (!groups[type]) groups[type] = [];
            groups[type].push(c);
        });

        // Sort each group by date descending (newest first)
        Object.keys(groups).forEach(function(t) {
            groups[t].sort(function(a, b) {
                return (b.date || '').localeCompare(a.date || '');
            });
        });

        // Type order — new session-log types (lowercase) first so recent
        // work surfaces at top of the changelog, then legacy uppercase types.
        // Any type not listed here gets auto-appended at the end (see below).
        var typeOrder = ['session', 'ingest', 'Deploy', 'Feature', 'Data', 'Fix', 'Bugfix', 'Docs', 'Correction',
                         'PDF Analysis', 'Web Collection', 'Data Collection', 'Reference', 'SOTA'];
        var typeColors = {
            'session': 'bg-blue-900 text-blue-300',
            'ingest': 'bg-cyan-900 text-cyan-300',
            'Deploy': 'bg-green-900 text-green-300',
            'Feature': 'bg-blue-900 text-blue-300',
            'Data': 'bg-cyan-900 text-cyan-300',
            'Fix': 'bg-orange-900 text-orange-300',
            'Bugfix': 'bg-orange-900 text-orange-300',
            'Docs': 'bg-slate-700 text-slate-300',
            'Correction': 'bg-red-900 text-red-300',
            'PDF Analysis': 'bg-purple-900 text-purple-300',
            'Web Collection': 'bg-yellow-900 text-yellow-300',
            'Data Collection': 'bg-gray-700 text-gray-300',
            'Reference': 'bg-indigo-900 text-indigo-300',
            'SOTA': 'bg-emerald-900 text-emerald-300',
            'Other': 'bg-gray-800 text-gray-400'
        };
        var typeLabels = {
            'session': 'Session',
            'ingest': 'Ingest'
        };

        // Auto-append any types not in typeOrder (e.g. future-added types)
        Object.keys(groups).forEach(function(t) {
            if (typeOrder.indexOf(t) === -1) typeOrder.push(t);
        });

        typeOrder.forEach(function(type) {
            var items = groups[type];
            if (!items || items.length === 0) return;

            var section = document.createElement('div');
            section.className = 'mb-6';

            var h3 = document.createElement('h3');
            h3.className = 'text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3';
            h3.textContent = (typeLabels[type] || type) + ' (' + items.length + ')';
            section.appendChild(h3);

            items.forEach(function(change) {
                var card = document.createElement('div');
                card.className = 'flex items-start gap-3 py-2 border-t border-gray-800';

                var badge = document.createElement('span');
                badge.className = 'inline-block px-2 py-0.5 rounded text-xs whitespace-nowrap mt-0.5 ' + (typeColors[type] || 'bg-gray-800 text-gray-400');
                badge.textContent = change.date || '';
                card.appendChild(badge);

                var content = document.createElement('div');
                content.className = 'text-sm flex-1 min-w-0';

                // Two schemas coexist in changelog.json:
                // - Session/ingest/Feature/Fix entries: {title, detail}
                // - Legacy SOTA entries: {benchmark_id, new_model, new_value}
                var titleText = change.title || change.benchmark_id || '';
                var title = document.createElement('span');
                title.className = 'text-gray-200 font-medium';
                title.textContent = titleText;
                content.appendChild(title);

                if (change.new_model) {
                    content.appendChild(document.createTextNode(' \u2014 '));
                    var model = document.createElement('span');
                    model.className = 'text-gray-400';
                    model.textContent = change.new_model;
                    content.appendChild(model);
                }

                if (change.new_value) {
                    var val = document.createElement('span');
                    val.className = 'ml-2 text-gray-500';
                    val.textContent = '(' + change.new_value + ')';
                    content.appendChild(val);
                }

                // Render detail as a collapsed second line \u2014 session/ingest
                // entries carry the full session summary here (200-3000 chars).
                if (change.detail) {
                    var det = document.createElement('div');
                    det.className = 'text-xs text-gray-500 mt-1 leading-relaxed';
                    det.textContent = change.detail;
                    content.appendChild(det);
                }

                card.appendChild(content);
                section.appendChild(card);
            });

            container.appendChild(section);
        });
    }
};

App.loadEnrichment = function () {
    if (App.data.enrichment !== null) return Promise.resolve(App.data.enrichment);
    if (App._enrichmentPromise) return App._enrichmentPromise;
    App._enrichmentPromise = fetch(App.dataUrl('data/model_enrichment.json'))
        .then(function (r) { return r.ok ? r.json() : { models: {} }; })
        .then(function (d) {
            App.data.enrichment = d.models || {};
            return App.data.enrichment;
        })
        .catch(function () {
            console.warn('[modal] model_enrichment.json not loadable; architecture sections hidden');
            App.data.enrichment = {};
            return App.data.enrichment;
        });
    return App._enrichmentPromise;
};

App.loadHFMetadata = function () {
    if (App.data.hfMetadata !== undefined && App.data.hfMetadata !== null) {
        return Promise.resolve(App.data.hfMetadata);
    }
    if (App._hfMetadataPromise) return App._hfMetadataPromise;
    App._hfMetadataPromise = fetch(App.dataUrl('data/hf_metadata.json'))
        .then(function (r) { return r.ok ? r.json() : { models: {} }; })
        .then(function (d) {
            App.data.hfMetadata = d.models || {};
            return App.data.hfMetadata;
        })
        .catch(function () {
            console.warn('[modal] hf_metadata.json not loadable');
            App.data.hfMetadata = {};
            return App.data.hfMetadata;
        });
    return App._hfMetadataPromise;
};

document.addEventListener('DOMContentLoaded', function() { App.init(); });
