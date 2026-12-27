(function () {
  if (window.__yooplaI18n) return;

  function normalizeLang(raw) {
    if (typeof raw !== 'string') return '';
    const s = raw.trim().toLowerCase();
    if (!s) return '';
    if (s.startsWith('tr')) return 'tr';
    if (s.startsWith('en')) return 'en';
    return '';
  }

  let currentLang =
    normalizeLang(window.__yooplaLang) ||
    ((navigator.language || '').toLowerCase().startsWith('tr') ? 'tr' : 'en');

  window.__yooplaLang = currentLang;
  try {
    document.documentElement.dataset.yooplaLang = currentLang;
  } catch (e) {}

  const DAYS_FULL = {
    Pazar: 'Sunday',
    Pazartesi: 'Monday',
    Salı: 'Tuesday',
    Çarşamba: 'Wednesday',
    Perşembe: 'Thursday',
    Cuma: 'Friday',
    Cumartesi: 'Saturday'
  };

  const DAYS_SHORT = {
    Bugün: 'Today',
    Paz: 'Sun',
    Pzt: 'Mon',
    Sal: 'Tue',
    Çar: 'Wed',
    Per: 'Thu',
    Cum: 'Fri',
    Cmt: 'Sat',
    Today: 'Today',
    Sun: 'Sun',
    Mon: 'Mon',
    Tue: 'Tue',
    Wed: 'Wed',
    Thu: 'Thu',
    Fri: 'Fri',
    Sat: 'Sat'
  };

  const POMO_PHASE = {
    Odak: 'Focus',
    Duraklatıldı: 'Paused',
    Mola: 'Break'
  };

  // Exact Turkish -> English UI dictionary covering studio_ui.js, studio_extras.js, studio_skins.js
  const DICT = {
    // Weekdays & time words
    'Pazar': 'Sunday',
    'Pazartesi': 'Monday',
    'Salı': 'Tuesday',
    'Çarşamba': 'Wednesday',
    'Perşembe': 'Thursday',
    'Cuma': 'Friday',
    'Cumartesi': 'Saturday',
    'Paz': 'Sun',
    'Pzt': 'Mon',
    'Sal': 'Tue',
    'Çar': 'Wed',
    'Per': 'Thu',
    'Cum': 'Fri',
    'Cmt': 'Sat',
    'Bugün': 'Today',
    'Az önce': 'Just now',

    // Greetings
    'Günaydın': 'Good morning',
    'İyi günler': 'Good afternoon',
    'İyi akşamlar': 'Good evening',
    'İyi geceler': 'Good night',

    // Layout stages
    'Tam Görünüm (3 Sütun)': 'Full View (3 Columns)',
    'Dar İkon Çubuğu': 'Compact Icon Rail',
    'Sol Sütun Gizli': 'Sidebar Hidden',
    'Saf Deck / Walkman Modu': 'Pure Deck / Walkman Mode',

    // Sidebar navigation & library
    'Ana Sayfa': 'Home',
    'Keşfet': 'Explore',
    'Yeni & Popüler': 'New & Popular',
    'Geçmiş': 'History',
    'İstatistikler': 'Stats',
    'Kitaplığın': 'Your Library',
    'Listeler': 'Playlists',
    'Albümler': 'Albums',
    'Sanatçılar': 'Artists',
    'Kitaplıkta ara…': 'Search your library…',
    'Yeni çalma listesi oluştur (⌘N)': 'Create new playlist (⌘N)',
    'Hakkında, Yasal Uyarılar & Teşekkürler': 'About, Legal Notices & Acknowledgements',
    'Hakkında & Yasal': 'About & Legal',
    'Kitaplık yüklenemedi': 'Could not load library',
    'Eşleşen öğe yok': 'No matching items',
    'Sanatçı': 'Artist',
    'Albüm': 'Album',
    'Liste': 'Playlist',

    // Topbar
    'Geri (⌘[)': 'Back (⌘[)',
    'İleri (⌘])': 'Forward (⌘])',
    'Şarkı, sanatçı, albüm veya podcast ara': 'Search songs, artists, albums, or podcasts',

    // Right "Now Playing" panel
    'Şu an çalıyor': 'Now Playing',
    'Şarkı / Video Geçişi (⇧⌘S)': 'Switch Song / Video (⇧⌘S)',
    'Şarkı': 'Song',
    'Video': 'Video',
    'Çalmaya hazır': 'Ready to play',
    'Bir şarkı seç': 'Choose a song',
    'Beğen (⌘L)': 'Like (⌘L)',
    'Sıradaki': 'Up Next',
    'Sözler': 'Lyrics',
    'Paneli gizle / Kataloğa dön': 'Hide panel / Return to catalog',
    'Bir şarkı çaldığında sıradakiler burada görünür.': 'Up next tracks will appear here when a song is playing.',
    'Bu şarkı için söz bulunamadı.': 'No lyrics found for this song.',
    'Şarkı sözleri yükleniyor…': 'Loading lyrics…',
    'Sanatçı ve benzer içerik bilgisi yok.': 'No artist or related info available.',
    'Sanatçı bilgisi yükleniyor…': 'Loading artist info…',
    'Benzer içerik bulunamadı.': 'No related content found.',

    // Bottom player bar
    'Şu an çalıyor panelini aç/kapat': 'Toggle Now Playing panel',
    'Hazır': 'Ready',
    'Beğenme': 'Dislike',
    'Karıştır: Kapalı': 'Shuffle: Off',
    'Karıştır: Açık': 'Shuffle: On',
    'Karışık Çalma: Açık': 'Shuffle: On',
    'Karışık Çalma: Kapalı': 'Shuffle: Off',
    'Önceki (⌥⌘←)': 'Previous (⌥⌘←)',
    'Oynat (⌘P)': 'Play (⌘P)',
    'Oynat / Duraklat (⌘P)': 'Play / Pause (⌘P)',
    'Duraklat / Devam Et (⌘P)': 'Pause / Resume (⌘P)',
    'Sonraki (⌥⌘→)': 'Next (⌥⌘→)',
    'Tekrarla: Kapalı': 'Repeat: Off',
    'Tekrarla: Tüm Liste': 'Repeat: All',
    'Tekrarla: Tek Şarkı (1)': 'Repeat: One (1)',
    'Tekrarlama Kapalı': 'Repeat: Off',
    'Şarkı Sözleri (⇧⌘L)': 'Lyrics (⇧⌘L)',
    'Şu an çalıyor paneli (⇧⌘Q)': 'Now Playing panel (⇧⌘Q)',
    'Sesi Kapat / Aç': 'Mute / Unmute',
    'Mini Oynatıcı (⇧⌘M)': 'Mini Player (⇧⌘M)',
    'Tam Ekran Şu An Çalıyor / Karaoke (⇧⌘F)': 'Full Screen Now Playing / Lyrics (⇧⌘F)',
    'Sanatçı sayfasına git': 'Go to artist page',
    'Albüme git': 'Go to album',

    // Search palette & full search
    'Ne dinlemek istersin? (Enter ile tam sonuçlar)': 'What do you want to listen to? (Enter for full results)',
    'Kapat (Esc)': 'Close (Esc)',
    'Hızlı eylemler': 'Quick actions',
    'Beğenilen Müzikler': 'Liked Music',
    'Beğenilen Müzikleri çal': 'Play Liked Music',
    'Kişisel listen': 'Your personal playlist',
    'Dinleme Geçmişini Aç': 'Open Listening History',
    'Daha önce dinlediğin tüm şarkılar': 'All songs you’ve played before',
    'Son dinlediklerin': 'Recently played',
    'Kitaplığından': 'From your library',
    'Aranıyor…': 'Searching…',
    'En iyi sonuç': 'Top result',
    'Arama başarısız': 'Search failed',
    'Şarkı, albüm, sanatçı veya liste ara…': 'Search songs, albums, artists, or playlists…',
    'Tümü': 'All',
    'Şarkılar': 'Songs',
    'Arama sonuçları': 'Search results',
    'Ara': 'Search',
    'SANATÇI': 'ARTIST',
    'ŞARKI': 'SONG',
    'ÖNE ÇIKAN': 'FEATURED',
    'Sayfayı Aç': 'Open Page',

    // Load errors
    'Ana sayfa yüklenemedi. Yenilemeyi dene (⌘R).': 'Could not load Home. Try refreshing (⌘R).',
    'Keşfet yüklenemedi.': 'Could not load Explore.',
    'Yeni çıkanlar yüklenemedi.': 'Could not load New Releases.',
    'İçerik yüklenemedi.': 'Could not load content.',
    'Arama sonucu alınamadı.': 'Could not load search results.',

    // Cards, tracks, shelves, scroll strips
    'Oynat': 'Play',
    'Seçenekler': 'Options',
    'Daha az göster': 'Show less',
    'Tümünü gör': 'See all',
    'Sola kaydır': 'Scroll left',
    'Sağa kaydır': 'Scroll right',

    // Home moods & Work mode
    'Sözsüz enstrümantal • Chill Lounge, Jazz, Lo-Fi, Piyano ve Focus': 'Instrumental only • Chill Lounge, Jazz, Lo-Fi, Piano & Focus',
    'Uyku ve dinlenme için sakin, sözsüz akışlar': 'Calm, instrumental flows for sleep and relaxation',
    'Sözsüz çalışma müzikleri (enstrümantal)': 'Instrumental music for work and focus',
    'Uyku ve dinlenme müzikleri': 'Music for sleep and relaxation',
    'Hepsi': 'All',
    'Piyano & Klasik': 'Piano & Classical',
    'Sözlü şarkıları gizler ve çalarsa otomatik atlar': 'Hides vocal tracks and automatically skips them if played',
    'Sözsüz': 'Instrumental',

    // Explore, New & Popular, Detail
    'Türler, ruh halleri (Chill, Jazz, Klasik…) ve yeni listeler': 'Genres, moods (Chill, Jazz, Classical…) and new playlists',
    'Son Çıkan Albümler': 'New Albums',
    'Popüler Albümler': 'Popular Albums',
    'Listeler (Charts)': 'Charts',
    'Son çıkan albümler, çok dinlenen popüler albümler ve listeler': 'Latest albums, popular releases, and top charts',
    'Karışık çal': 'Shuffle',
    'Düzenle': 'Edit',

    // History page
    'Dinlediğin şarkı veya sanatçıyı geçmişte ara…': 'Search songs or artists in your history…',
    'Dinleme Geçmişi': 'Listening History',
    'Bu Mac\'te ve YouTube Music hesabında daha önce dinlediğin tüm parçalar': 'All tracks you’ve listened to on this Mac and in your YouTube Music account',
    'Yenile': 'Refresh',
    'BU MAC UYGULAMASINDA': 'ON THIS MAC',
    'Son Dinlediklerin': 'Recently Played',
    'YOUTUBE MUSIC HESAP GEÇMİŞİ': 'YOUTUBE MUSIC ACCOUNT HISTORY',
    'Daha Önce': 'Earlier',
    'Henüz dinleme geçmişi kaydı bulunmuyor. Bir şarkı çaldığında anında buraya eklenir.': 'No listening history yet. Songs you play will appear here right away.',

    // Column collapse/expand ears
    'Sol sütunu ikon çubuğuna daralt (⌘B)': 'Collapse sidebar to icon rail (⌘B)',
    'Sol sütunu sağa doğru tam aç (⇧⌘B)': 'Expand sidebar fully (⇧⌘B)',
    'Sol sütunu tamamen sola gizle (⌘B)': 'Hide sidebar completely (⌘B)',
    'Sol kenar çubuğunu sağa çekerek aç (⇧⌘B)': 'Show sidebar (⇧⌘B)',
    'Kataloğu sola doğru geri aç (⇧⌘B)': 'Restore catalog view (⇧⌘B)',
    'Şu an çalıyor / Deck panelini aç (⇧⌘Q)': 'Open Now Playing / Deck panel (⇧⌘Q)',
    'Kataloğu sağdaki Deck içine katla • Saf Deck / Walkman modu (⌃⌘4)': 'Collapse catalog into Deck • Pure Deck / Walkman mode (⌃⌘4)',

    // Mini iPod payloads
    'Otomatik liste': 'Auto playlist',
    'Çalma listesi': 'Playlist',
    'Çalma Listesi': 'Playlist',
    'Şarkı Sözleri': 'Lyrics',
    'Bu parça için şarkı sözü bulunamadı.': 'No lyrics found for this track.',
    'Şarkı sözleri yüklenemedi.': 'Could not load lyrics.',

    // Top tools: Pomodoro & Sleep Timer
    'Pomodoro Odak Sayacı (⇧⌘P)': 'Pomodoro Focus Timer (⇧⌘P)',
    'Odak': 'Focus',
    'Duraklatıldı': 'Paused',
    'Mola': 'Break',
    'Uyku Zamanlayıcısı': 'Sleep Timer',
    'Şarkı sonu': 'End of track',
    'Şarkı Sonu': 'End of Track',
    'Pomodoro Odak Sayacı': 'Pomodoro Focus Timer',
    '25 / 5 Başlat': 'Start 25 / 5',
    '50 / 10 Derin': '50 / 10 Deep',
    'Devam Et': 'Resume',
    'Duraklat': 'Pause',
    'Bitir': 'Stop',
    'Başlayınca sözsüz Work müziği aç': 'Start instrumental Work music on begin',
    'Molada sesi otomatik kıs (%20)': 'Automatically dim volume on break (20%)',
    '15 Dakika': '15 Minutes',
    '30 Dakika': '30 Minutes',
    '45 Dakika': '45 Minutes',
    '60 Dakika': '60 Minutes',
    '90 Dakika': '90 Minutes',
    'Zamanlayıcıyı İptal Et': 'Cancel Timer',
    'Süre biterken ses son 15 saniyede yumuşakça kısılır ve müzik durur.': 'Volume gently fades out over the last 15 seconds before playback stops.',
    'Pomodoro durduruldu': 'Pomodoro stopped',
    'Uyku zamanlayıcısı kapatıldı': 'Sleep timer canceled',
    'Bu şarkı bitince müzik duracak': 'Playback will stop after this track',
    'POMODORO TAMAMLANDI': 'POMODORO COMPLETE',
    'MOLA BİTTİ': 'BREAK OVER',
    'Yeni odak seansı başladı': 'New focus session started',
    'Mola bitti • Yeni odak seansı başladı': 'Break over • New focus session started',
    'UYKU ZAMANLAYICISI': 'SLEEP TIMER',
    'Müzik durduruldu': 'Playback stopped',
    'Uyku zamanlayıcısı müziği durdurdu': 'Sleep timer stopped playback',
    'Şarkı tamamlandı ve durduruldu': 'Track finished and playback stopped',
    'Şarkı bitti • Müzik durduruldu': 'Track ended • Playback stopped',
    'Saate göre otomatik Work modu açıldı': 'Auto-switched to Work mode for current time',
    'Saate göre otomatik Sleep modu açıldı': 'Auto-switched to Sleep mode for current time',
    'Sadece Sözsüz filtresi aktif': 'Instrumental Only filter enabled',
    'Sadece Sözsüz filtresi kapatıldı': 'Instrumental Only filter disabled',
    'Sözlü parça otomatik atlandı (Sadece Sözsüz)': 'Vocal track skipped automatically (Instrumental Only)',

    // Queue & Context Menu
    'Parça': 'Track',
    'Bu öğe doğrudan sıraya eklenemiyor': 'This item cannot be added directly to the queue',
    'Özel sıra sıfırlandı': 'Custom queue reset',
    'Sıfırla': 'Reset',
    'Sürükle sırala': 'Drag to reorder',
    'Sürükleyerek sırala': 'Drag to reorder',
    'Sıradan kaldır': 'Remove from queue',
    'Şimdi Çal': 'Play Now',
    'Sıradaki Olarak Çal': 'Play Next',
    'Sıraya Ekle': 'Add to Queue',
    'Bu Şarkıdan Radyo Başlat': 'Start Radio from Song',
    'Radyo başlatılıyor…': 'Starting radio…',
    'Yeni Liste Oluştur…': 'Create New Playlist…',
    'Listeye eklenemedi (yetki kontrolü)': 'Could not add to playlist (check permissions)',
    'Çalma Listesine Ekle ▸': 'Add to Playlist ▸',
    'Bu Listeden Çıkar': 'Remove from This Playlist',
    'Parça listeden çıkarıldı': 'Track removed from playlist',
    'Parça çıkarılamadı': 'Could not remove track',
    'Sanatçıya Git': 'Go to Artist',
    'Albüme Git': 'Go to Album',
    'Bağlantıyı Kopyala': 'Copy Link',
    'Bağlantı panoya kopyalandı': 'Link copied to clipboard',

    // Playlist & Automation & About Modals
    'Örn: Gece Kodlama, Sabah Jazz…': 'e.g. Late Night Coding, Morning Jazz…',
    'İsteğe bağlı açıklama': 'Optional description',
    'Gizli (Sadece ben)': 'Private (Only me)',
    'Liste Dışı (Bağlantıya sahip olanlar)': 'Unlisted (Anyone with the link)',
    'Herkese Açık': 'Public',
    'Çalma listesi oluşturuluyor…': 'Creating playlist…',
    'Liste oluşturulamadı': 'Could not create playlist',
    'Yeni Liste Oluştur ve Şarkıyı Ekle': 'Create New Playlist & Add Song',
    'Yeni Çalma Listesi': 'New Playlist',
    'Liste Adı': 'Playlist Name',
    'Açıklama': 'Description',
    'Gizlilik': 'Privacy',
    'Vazgeç': 'Cancel',
    'Oluştur': 'Create',
    'Liste güncellendi': 'Playlist updated',
    'Liste güncellenemedi': 'Could not update playlist',
    'Çalma Listesini Düzenle': 'Edit Playlist',
    'Liste silinemedi': 'Could not delete playlist',
    'Listeyi Sil': 'Delete Playlist',
    'Kaydet': 'Save',
    'Work (Sözsüz) Başlat': 'Start Work (Instrumental)',
    'Work • Jazz Başlat': 'Start Work • Jazz',
    'Sleep (Uyku) Başlat': 'Start Sleep',
    'Pomodoro 25/5 Başlat': 'Start Pomodoro 25/5',
    '30 dk Uyku Zamanlayıcısı': '30-min Sleep Timer',
    'Oynat / Duraklat': 'Play / Pause',
    'macOS Odak & Kısayollar Entegrasyonu': 'macOS Focus & Shortcuts Integration',
    'Uygulama hem yerel macOS Kısayollar (AppIntents) eylemlerini hem de özel URL komutlarını destekler. macOS Kısayollar uygulamasında "URL\'leri Aç" eylemine aşağıdaki adresleri vererek Çalışma veya Uyku Odak moduna bağlayabilirsin:':
      'Yoopla supports both native macOS Shortcuts (AppIntents) actions and custom URL commands. Pass any of the URLs below to the "Open URLs" action in Apple Shortcuts to trigger Work or Sleep Focus modes automatically:',
    'Kopyala': 'Copy',
    'Kısayollar Uygulamasını Aç': 'Open Shortcuts App',
    'Tamam': 'Done',
    'Kapat': 'Close',
    'Odak & Kısayollar…': 'Focus & Shortcuts…',
    'Bağımsız, resmi olmayan kişisel macOS müzik stüdyosu': 'Independent, unofficial personal macOS music studio',
    'Bağımsızlık Bildirimi (Disclaimer)': 'Independence Notice (Disclaimer)',
    'Ticari Markalar & Fikri Mülkiyet': 'Trademarks & Intellectual Property',
    'Teşekkürler, Teknolojiler & Gizlilik (Acknowledgements)': 'Acknowledgements, Technologies & Privacy',

    // Artist page
    '✓ Abone Olundu': '✓ Subscribed',
    'Abone Ol': 'Subscribe',
    'Abonelikten çıkıldı': 'Unsubscribed',
    'Radyo': 'Radio',
    'Popüler Şarkılar': 'Top Songs',
    'Hakkında': 'About',

    // Fullscreen immersive
    'Beğen': 'Like',
    'Tam Ekran Şu An Çalıyor': 'Full Screen Now Playing',
    'Orijinal Video / YouTube Görünümü': 'Original Video / YouTube View',
    'Video Modu': 'Video Mode',

    // Stats page
    'Bilinmeyen Sanatçı': 'Unknown Artist',
    'Son 7 Gün Dinleme': 'Last 7 Days Listening',
    'Dinlenen Parça': 'Tracks Played',
    'Farklı Sanatçı': 'Unique Artists',
    'Odak (Pomodoro)': 'Focus (Pomodoro)',
    'Haftalık Dinleme Dağılımı': 'Weekly Listening Breakdown',
    'Dakika / Gün': 'Minutes / Day',
    'En Çok Dinlenen Şarkılar': 'Top Played Songs',
    'Şarkı dinledikçe özetin burada oluşacak (yalnızca bu Mac\'te saklanır).':
      'Your listening summary will build up here as you play music (stored locally on this Mac only).',
    'En Çok Dinlenen Sanatçılar': 'Top Played Artists',
    'Son Dinlenenler Geçmişi': 'Recent Listening History',
    'Dinleme geçmişi sıfırlandı': 'Listening history cleared',
    'Geçmişi Sıfırla': 'Clear History',
    'İstatistikler & Geçmiş': 'Stats & History',
    'Kişisel haftalık dinleme özetin • Tüm veriler yalnızca bu Mac üzerinde saklanır':
      'Your personal weekly listening summary • All data is stored locally on this Mac',

    // Skins & hardware decks
    'Saf siyah yüzeyler + kapaktan dinamik ışıltı': 'Pure black surfaces + dynamic cover-art glow',
    'VARSAYILAN': 'DEFAULT',
    'Masaüstünü arkadan bulanık geçiren gerçek Mac camı': 'Real translucent macOS glass blurring the desktop behind',
    'GERÇEK CAM': 'REAL GLASS',
    '1999 çelik çerçeve, fosfor LED ve canlı spektrum': '1999 steel bezel, phosphor LEDs, and live spectrum',
    'Fırçalanmış gümüş kasa, mavi bar ve canlı Click Wheel': 'Brushed silver chassis, blue bar, and live Click Wheel',
    '1979 metalik kobalt mavi & gümüş kasa, C-60 kaset ve HOTLINE tuşu': '1979 metallic cobalt-blue & silver body, C-60 tape, and HOTLINE button',
    'Fırçalanmış gümüş alüminyum Pioneer/Marantz amfi paneli ve çift analog VU': 'Brushed silver aluminum Pioneer/Marantz amp faceplate & dual analog VU',
    'Sıcak ceviz dokusu, 33⅓ RPM dönen plak ve serif başlık': 'Warm walnut finish, spinning 33⅓ RPM vinyl, and serif typography',
    '33⅓ PLAK': '33⅓ VINYL',
    'Yüzen koyu ada panelleri ve ikonik #1ED760 yeşil': 'Floating dark island panels and iconic #1ED760 green',
    'ADA DÜZENİ': 'ISLAND LAYOUT',
    'Derin gece moru, neon camgöbeği ve pembe lazer bar': 'Deep midnight violet, neon cyan, and pink laser bar',
    'Gündüz çalışırken göz yormayan sıcak kağıt görünümü': 'Eye-friendly warm paper look for daytime work',
    'AÇIK TEMA': 'LIGHT THEME',
    'HOTLINE aktif • Konuşma modu (%15 ses)': 'HOTLINE active • Talk mode (15% volume)',
    'HOTLINE kapatıldı • Önceki sese dönüldü': 'HOTLINE off • Volume restored',
    'Görselleştiriciyi değiştirmek için tıkla (18-Bant Gerçek FFT Spektrum / Canlı Osiloskop)':
      'Click to switch visualizer (18-Band Live FFT Spectrum / Oscilloscope)',
    'Peak (+0 VU üzeri)': 'Peak (above +0 VU)',
    'OUTPUT LEVEL (Yukarı/aşağı sürükle veya tekerlekle çevir)': 'OUTPUT LEVEL (Drag up/down or scroll wheel)',
    'Sesi Kapat / Aç (MUTE)': 'Mute / Unmute (MUTE)',
    'Karışık Çalma (ON / OFF)': 'Shuffle (ON / OFF)',
    'Tekrarlama (OFF / ALL / 1)': 'Repeat (OFF / ALL / 1)',
    'SÖZSÜZ': 'INSTR',
    'Sadece Sözsüz Filtresi (Dolby NR tarzı)': 'Instrumental Only Filter (Dolby NR style)',
    'TPS-L2 HOTLINE: Basınca konuşmaları duymak için müziği %15\'e kısar, tekrar basınca eski sese döner':
      'TPS-L2 HOTLINE: Press to duck music to 15% so you can hear conversations; press again to restore',
    'Halkada sürükleyerek sesi aç/kıs': 'Drag around the wheel to adjust volume',
    'Geri / Menü': 'Back / Menu',
    'Önceki Şarkı': 'Previous Track',
    'Sonraki Şarkı': 'Next Track',
    'Sekme Değiştir (Sıradaki / Sözler / Sanatçı)': 'Switch Tab (Up Next / Lyrics / Artist)',
    '✓ AKTİF': '✓ ACTIVE',
    'ÖZEL CSS': 'CUSTOM CSS',
    'SKİN': 'SKIN',
    'Kullanıcı özel CSS görünümü': 'Custom user CSS theme',
    'Özel Kullanıcı Skin\'leri (.css)': 'Custom User Skins (.css)',
    'Yeniden Tara': 'Rescan',
    'Klasörü Aç': 'Open Folder',
    'Henüz özel .css skin eklenmemiş. "Klasörü Aç" ile örnek şablonu kopyalayıp kendi skin\'ini oluşturabilirsin.':
      'No custom .css skins yet. Click "Open Folder" to duplicate the starter template and create your own.',
    'Skin & Deck Galerisi': 'Skin & Deck Gallery',
    'Donanım deck\'leri, retro oynatıcılar ve macOS Liquid Glass arasında anında geçiş yap':
      'Switch instantly between hardware decks, retro players, and macOS Liquid Glass',
    'Sabit donanım renkleri yerine her skin\'de albüm kapağından dinamik renk kullan':
      'Use dynamic album-art accent colors in every skin instead of fixed hardware colors',
    'Skin & Deck Galerisi (⇧⌘K)': 'Skin & Deck Gallery (⇧⌘K)',
    'Skin': 'Skins'
  };

  function translateKnownContext(label) {
    if (!label) return label;
    if (label === 'Beğenilen Müzikler') return 'Liked Music';
    const radioMatch = label.match(/^(.+) Radyosu$/);
    if (radioMatch) return `${radioMatch[1]} Radio`;
    return label;
  }

  function translateDurationPiece(dur) {
    let m;
    if ((m = dur.match(/^(\d+)\s+sa\s+(\d+)\s+dk$/))) return `${m[1]}h ${m[2]}m`;
    if ((m = dur.match(/^(\d+)\s+sa$/))) return `${m[1]}h`;
    if ((m = dur.match(/^(\d+)\s+dk$/))) return `${m[1]} min`;
    return dur;
  }

  const PATTERNS = [
    // Greetings / day headers
    [
      /^(Pazar|Pazartesi|Salı|Çarşamba|Perşembe|Cuma|Cumartesi) sabahı • Dinleme alışkanlıklarına göre hazırlandı$/,
      (_, day) => `${DAYS_FULL[day]} morning • Tailored to your listening`
    ],
    [
      /^(Pazar|Pazartesi|Salı|Çarşamba|Perşembe|Cuma|Cumartesi) öğleden sonrası • Dinleme alışkanlıklarına göre hazırlandı$/,
      (_, day) => `${DAYS_FULL[day]} afternoon • Tailored to your listening`
    ],
    [
      /^(Pazar|Pazartesi|Salı|Çarşamba|Perşembe|Cuma|Cumartesi) akşamı • Kaldığın yerden devam et$/,
      (_, day) => `${DAYS_FULL[day]} evening • Pick up where you left off`
    ],
    [
      /^(Pazar|Pazartesi|Salı|Çarşamba|Perşembe|Cuma|Cumartesi) gecesi • Sakin bir akış$/,
      (_, day) => `${DAYS_FULL[day]} night • A calm flow`
    ],

    // Relative times
    [/^(\d+)\s+dk önce$/, (_, n) => `${n}m ago`],
    [/^(\d+)\s+sa önce$/, (_, n) => `${n}h ago`],
    [/^(\d+)\s+gün önce$/, (_, n) => `${n}d ago`],

    // Durations & counts
    [/^(\d+)\s+şarkı$/, (_, n) => (n === '1' ? '1 song' : `${n} songs`)],
    [/^(\d+)\s+parça$/, (_, n) => (n === '1' ? '1 track' : `${n} tracks`)],
    [/^(\d+)\s+çalma$/, (_, n) => (n === '1' ? '1 play' : `${n} plays`)],
    [/^(\d+)\s+kez$/, (_, n) => (n === '1' ? '1 play' : `${n} plays`)],
    [/^(\d+)\s+sa\s+(\d+)\s+dk$/, (_, h, m) => `${h}h ${m}m`],
    [/^(\d+)\s+sa$/, (_, h) => `${h}h`],
    [/^(\d+)\s+dk$/, (_, m) => `${m} min`],
    [/^(\d+)dk$/, (_, m) => `${m}m`],
    [/^(.+?)\s+dinlendi$/, (_, dur) => `${translateDurationPiece(dur)} listened`],
    [
      /^(.+?)\s*•\s*(\d+)\s+kez\s*\((.+?)\)$/,
      (_, artist, n, dur) => `${artist} • ${n === '1' ? '1 play' : `${n} plays`} (${translateDurationPiece(dur)})`
    ],
    [/^(.+?)\s+dinleyici \/ abone$/, (_, n) => `${n} listeners / subscribers`],
    [/^Tümünü göster \((\d+)\)$/, (_, n) => `Show all (${n})`],
    [/^Bugün: (\d+) seans$/, (_, n) => `Today: ${n} ${n === '1' ? 'session' : 'sessions'}`],
    [/^(\d+) seans$/, (_, n) => `${n} ${n === '1' ? 'session' : 'sessions'}`],
    [/^(\d+) dk Odak Seansı$/, (_, n) => `${n} min Focus Session`],
    [/^(\d+) dk Dinlenme Molası$/, (_, n) => `${n} min Rest Break`],
    [/^(\d+) Dakika$/, (_, n) => `${n} Minutes`],
    [
      /^(Bugün|Paz|Pzt|Sal|Çar|Per|Cum|Cmt|Today|Sun|Mon|Tue|Wed|Thu|Fri|Sat):\s*(\d+)\s*dk$/,
      (_, day, mins) => `${DAYS_SHORT[day] || day}: ${mins} min`
    ],

    // Pomodoro & sleep timer & notifications
    [
      /^(\d{2}:\d{2})\s*•\s*(Odak|Duraklatıldı|Mola)$/,
      (_, mmss, phase) => `${mmss} • ${POMO_PHASE[phase] || phase}`
    ],
    [/^Pomodoro başladı \((\d+) dk odak\)$/, (_, n) => `Pomodoro started (${n} min focus)`],
    [/^(\d+) dk odak bitti!$/, (_, n) => `${n} min focus complete!`],
    [/^(\d+) dakika dinlenme molası başladı$/, (_, n) => `${n} min rest break started`],
    [/^Odak tamamlandı! (\d+) dk mola$/, (_, n) => `Focus complete! ${n} min break`],
    [/^(\d+) dakika derin çalışma$/, (_, n) => `${n} min deep work`],
    [/^Uyku zamanlayıcısı: (\d+) dakika$/, (_, n) => `Sleep timer: ${n} min`],

    // Context, search, queue, toasts, hardware controls
    [/^Sıradaki • (.+)$/, (_, ctx) => `Up Next • ${translateKnownContext(ctx)}`],
    [/^“(.+)” içinden çalıyor$/, (_, ctx) => `Playing from “${translateKnownContext(ctx)}”`],
    [/^“(.+)” için sonuç bulunamadı$/, (_, q) => `No results found for “${q}”`],
    [/^“(.+)” için tüm sonuçları görüntüle$/, (_, q) => `View all results for “${q}”`],
    [/^“(.+)” ile eşleşen geçmiş kaydı bulunamadı\.$/, (_, q) => `No history matches “${q}”.`],
    [/^Kopyalandı: (.+)$/, (_, v) => `Copied: ${v}`],
    [/^Sıraya eklendi: (.+)$/, (_, v) => `Added to queue: ${v}`],
    [/^Sıradaki olarak eklendi: (.+)$/, (_, v) => `Playing next: ${v}`],
    [/^“(.+)” oluşturuldu$/, (_, v) => `Created “${v}”`],
    [/^“(.+)” listesine eklendi$/, (_, v) => `Added to “${v}”`],
    [/^“(.+)” silindi$/, (_, v) => `Deleted “${v}”`],
    [/^(.+) sayfası açılıyor…$/, (_, v) => `Opening ${v}…`],
    [/^(.+) sanatçı sayfasına git$/, (_, v) => `Go to ${v} artist page`],
    [/^(.+) takip ediliyor$/, (_, v) => `Following ${v}`],
    [/^Sanatçı: (.+)$/, (_, v) => `Artist: ${v}`],
    [/^(.+) Radyosu$/, (_, v) => `${v} Radio`],
    [/^OUTPUT LEVEL • %(\d+) \(Sürükle veya kaydır\)$/, (_, n) => `OUTPUT LEVEL • ${n}% (Drag or scroll)`],
    [/^Click Wheel Ses: %(\d+)$/, (_, n) => `Click Wheel Volume: ${n}%`]
  ];

  const listeners = new Set();

  function raw(val) {
    if (val == null || val === false) return val;
    if (typeof val === 'object' && val.__yooplaRaw) return val;
    return { __yooplaRaw: true, text: String(val) };
  }

  function t(str) {
    if (str == null) return str;
    if (typeof str === 'object' && str.__yooplaRaw) return str.text;
    if (typeof str !== 'string') return String(str);
    if (currentLang === 'tr') return str;

    if (Object.prototype.hasOwnProperty.call(DICT, str)) {
      return DICT[str];
    }
    for (let i = 0; i < PATTERNS.length; i++) {
      const [re, repl] = PATTERNS[i];
      if (re.test(str)) {
        return str.replace(re, repl);
      }
    }
    return str;
  }

  function L(tr, en) {
    return currentLang === 'tr' ? tr : en;
  }

  function setLang(lang) {
    const next = normalizeLang(lang) || 'en';
    const changed = next !== currentLang;
    currentLang = next;
    window.__yooplaLang = next;
    try {
      document.documentElement.dataset.yooplaLang = next;
    } catch (e) {}
    if (changed) {
      listeners.forEach((fn) => {
        try {
          fn(next);
        } catch (e) {}
      });
    }
    return next;
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  window.__yooplaI18n = {
    getLang: () => currentLang,
    isEN: () => currentLang === 'en',
    isTR: () => currentLang === 'tr',
    L,
    t,
    raw,
    setLang,
    onChange,
    DICT
  };

  window.__yooplaSetLang = (lang) => window.__yooplaI18n.setLang(lang);
})();
