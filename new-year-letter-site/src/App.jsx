import { useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookHeart,
  Check,
  Heart,
  LockKeyhole,
  Mail,
  Play,
  Send,
  Sparkles,
} from 'lucide-react';
import { siteContent as content } from './content.js';
import { auth, db, firebaseReady } from './firebase.js';

const LOCAL_KEY = 'little-place-for-us-letters-v1';
const MUSIC_START_TIME = 3 * 60 + 22;
const MUSIC_SEGMENT_END_TIME = 4 * 60 + 28;
const MUSIC_SOURCE = '/Harry_Styles_-_Coming_Up_Roses_(mp3.pm).m4a';

function formatDate(value) {
  if (!value) return 'Just now';
  const date = value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return 'Saved';
  return new Intl.DateTimeFormat('en', {
    day: 'numeric', month: 'long', year: 'numeric',
  }).format(date);
}

function getTimestamp(value) {
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function getLetterPreview(message) {
  const preview = message.replace(/\s+/g, ' ').trim();
  return preview.length > 180 ? `${preview.slice(0, 180)}…` : preview;
}

function getLocalLetters() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
  } catch {
    return [];
  }
}

function App() {
  const [started, setStarted] = useState(false);
  const [musicPromptOpen, setMusicPromptOpen] = useState(false);
  const [musicStarting, setMusicStarting] = useState(false);
  const [musicError, setMusicError] = useState('');
  const audioRef = useRef(null);
  const [letterOpen, setLetterOpen] = useState(false);
  const [replyName, setReplyName] = useState(content.recipientName === 'Her name' ? '' : content.recipientName);
  const [replyText, setReplyText] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [selectedArchiveLetter, setSelectedArchiveLetter] = useState(null);
  const [archiveEmail, setArchiveEmail] = useState('');
  const [archivePassword, setArchivePassword] = useState('');
  const [user, setUser] = useState(null);
  const [archiveLetters, setArchiveLetters] = useState([]);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveError, setArchiveError] = useState('');

  useEffect(() => {
    if (!firebaseReady) return undefined;
    return onAuthStateChanged(auth, setUser);
  }, []);

  useEffect(() => {
    if (!user || !firebaseReady) return;
    let active = true;
    async function loadLetters() {
      setArchiveLoading(true);
      setArchiveError('');
      try {
        const lettersQuery = query(collection(db, 'letters'), orderBy('createdAt', 'desc'));
        const snapshot = await getDocs(lettersQuery);
        if (active) {
          setArchiveLetters(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
        }
      } catch (error) {
        if (active) setArchiveError(`Couldn't load the archive: ${error.message}`);
      } finally {
        if (active) setArchiveLoading(false);
      }
    }
    loadLetters();
    return () => { active = false; };
  }, [user]);

  const localLetters = useMemo(() => getLocalLetters(), [saved, archiveOpen]);
  const archiveEntries = useMemo(() => (
    firebaseReady
      ? archiveLetters
      : [...localLetters].sort((first, second) => getTimestamp(second.createdAt) - getTimestamp(first.createdAt))
  ), [archiveLetters, localLetters]);

  async function submitReply(event) {
    event.preventDefault();
    setSaveError('');
    setSaved(false);
    const trimmedMessage = replyText.trim();
    const trimmedName = replyName.trim() || content.recipientName;
    if (trimmedMessage.length < 2) {
      setSaveError('Write a little something before saving your letter.');
      return;
    }
    if (trimmedMessage.length > 10000) {
      setSaveError('Keep the letter under 10,000 characters.');
      return;
    }

    setSaving(true);
    try {
      if (firebaseReady) {
        await addDoc(collection(db, 'letters'), {
          senderName: trimmedName,
          message: trimmedMessage,
          createdAt: serverTimestamp(),
        });
      } else {
        const nextLetters = [
          ...getLocalLetters(),
          { id: crypto.randomUUID(), senderName: trimmedName, message: trimmedMessage, createdAt: new Date().toISOString() },
        ];
        localStorage.setItem(LOCAL_KEY, JSON.stringify(nextLetters));
      }
      setReplyText('');
      setSaved(true);
    } catch (error) {
      setSaveError(`Your letter wasn't saved: ${error.message}`);
    } finally {
      setSaving(false);
    }
  }

  async function loginToArchive(event) {
    event.preventDefault();
    setArchiveError('');
    try {
      await signInWithEmailAndPassword(auth, archiveEmail.trim(), archivePassword);
      setArchivePassword('');
    } catch (error) {
      setArchiveError('Could not sign in. Check the email and password, then try again.');
    }
  }

  async function refreshArchive() {
    if (!firebaseReady || !user) return;
    setArchiveLoading(true);
    setArchiveError('');
    try {
      const lettersQuery = query(collection(db, 'letters'), orderBy('createdAt', 'desc'));
      const snapshot = await getDocs(lettersQuery);
      setArchiveLetters(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    } catch (error) {
      setArchiveError(`Couldn't load the archive: ${error.message}`);
    } finally {
      setArchiveLoading(false);
    }
  }

  function scrollTo(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function openArchive() {
    setSelectedArchiveLetter(null);
    setArchiveOpen(true);
    window.scrollTo({ top: 0 });
  }

  function closeArchive() {
    setArchiveOpen(false);
    setSelectedArchiveLetter(null);
  }

  function openArchiveLetter(letter) {
    setSelectedArchiveLetter(letter);
    window.scrollTo({ top: 0 });
  }

  async function playSurpriseMusic() {
    const audio = audioRef.current;
    if (!audio) return;

    setMusicStarting(true);
    setMusicError('');
    try {
      if (audio.error) {
        throw new Error('Audio could not be loaded.');
      }

      if (audio.readyState < 1) {
        await new Promise((resolve, reject) => {
          const onLoadedMetadata = () => {
            audio.removeEventListener('error', onError);
            resolve();
          };
          const onError = () => {
            audio.removeEventListener('loadedmetadata', onLoadedMetadata);
            reject(new Error('Audio could not be loaded.'));
          };
          audio.addEventListener('loadedmetadata', onLoadedMetadata, { once: true });
          audio.addEventListener('error', onError, { once: true });
        });
      }

      if (Number.isFinite(audio.duration) && audio.duration <= MUSIC_START_TIME) {
        throw new Error('The audio is too short to start at 3:22.');
      }

      audio.currentTime = MUSIC_START_TIME;
      if (audio.seeking) {
        await new Promise((resolve, reject) => {
          const onSeeked = () => {
            audio.removeEventListener('error', onError);
            resolve();
          };
          const onError = () => {
            audio.removeEventListener('seeked', onSeeked);
            reject(new Error('Audio could not seek to 3:22.'));
          };
          audio.addEventListener('seeked', onSeeked, { once: true });
          audio.addEventListener('error', onError, { once: true });
        });
      }
      await audio.play();
      setStarted(true);
      setMusicPromptOpen(false);
    } catch (error) {
      setMusicError(`Couldn't start the music: ${error.message}`);
    } finally {
      setMusicStarting(false);
    }
  }

  function handleMusicTimeUpdate(event) {
    if (event.currentTarget.currentTime >= MUSIC_SEGMENT_END_TIME) {
      event.currentTarget.currentTime = 0;
    }
  }

  return (
    <main>
      {!started && !musicPromptOpen && (
        <div className="intro-screen">
          <div className="intro-glow intro-glow-one" />
          <div className="intro-glow intro-glow-two" />
          <div className="intro-card">
            <span className="eyebrow"><Sparkles size={13} /> A NEW YEAR, A LITTLE SURPRISE</span>
            <div className="intro-heart"><Heart size={28} fill="currentColor" /></div>
            <p className="script intro-kicker">for my favourite person</p>
            <h1>{content.openingLine}</h1>
            <p className="intro-copy">{content.openingSubline}</p>
            <button className="button button-dark" onClick={() => setMusicPromptOpen(true)}>
              Open your surprise <ArrowRight size={17} />
            </button>
            <span className="intro-footnote">made with love · {content.year}</span>
          </div>
          <span className="floating-heart floating-heart-a">♡</span>
          <span className="floating-heart floating-heart-b">♡</span>
        </div>
      )}

      {!started && musicPromptOpen && (
        <div className="music-screen">
          <div className="music-prompt">
            <button
              className="music-play-button"
              onClick={playSurpriseMusic}
              disabled={musicStarting}
              aria-label="Play the surprise"
            >
              <Play size={27} fill="currentColor" />
            </button>
            <div className="music-instruction" aria-hidden="true">
              <ArrowLeft size={27} />
              <span className="script">click on it</span>
            </div>
          </div>
          {musicError && <p className="music-error" role="alert">{musicError}</p>}
        </div>
      )}

      <audio
        ref={audioRef}
        src={MUSIC_SOURCE}
        onTimeUpdate={handleMusicTimeUpdate}
        loop
        preload="metadata"
        hidden
      />

      <div className={`site-shell ${started && !archiveOpen ? 'site-shell-visible' : ''} ${archiveOpen ? 'site-shell-hidden' : ''}`}>
        <header className="topbar">
          <a href="#top" className="brand" onClick={(event) => { event.preventDefault(); scrollTo('top'); }}>
            <span className="brand-mark"><Heart size={15} fill="currentColor" /></span>
            <span>{content.siteTitle}</span>
          </a>
          <nav className="desktop-nav" aria-label="Main navigation">
            <button onClick={() => scrollTo('letter')}>The letter</button>
            <button onClick={() => scrollTo('memories')}>Memories</button>
            <button onClick={() => scrollTo('your-turn')}>Your turn</button>
          </nav>
          <button className="archive-link" onClick={openArchive}>
            <LockKeyhole size={14} /> Our archive
          </button>
        </header>

        <section className="hero section-wrap" id="top">
          <div className="hero-copy">
            <span className="eyebrow"><span className="eyebrow-dot" /> JANUARY 1ST, 2027 · A NEW BEGINNING</span>
            <p className="script hero-script">Ending the year, together</p>
            <h2>Happy New Year,<br /><em>{content.recipientName === 'Her name' ? 'my favourite person' : content.recipientName}.</em></h2>
            <p className="hero-description">Here's to the little things, the big things, the silly moments, and every memory we haven't made yet.</p>
            <button className="text-link" onClick={() => scrollTo('letter')}>There's a letter for you <ArrowDown size={16} /></button>
          </div>
          <div className="hero-photo-wrap">
            <div className="hero-photo-frame">
              <img src="/images/metro-mirror.webp" alt="A mirror selfie of the two of you at a metro station" />
            </div>
            <div className="photo-note"><span className="script">my favourite view</span><Heart size={16} fill="currentColor" /></div>
            <span className="hero-sparkle sparkle-one">✳</span>
            <span className="hero-sparkle sparkle-two">✧</span>
          </div>
        </section>

        <section className="letter-section section-wrap" id="letter">
          <div className="section-heading">
            <span className="eyebrow">01 · SOMETHING I WROTE FOR YOU</span>
            <h2>A little letter for this new year,<br /><em>from me to you.</em></h2>
            <p>Take your time. This one's yours.</p>
          </div>

          <div className={`envelope-stage ${letterOpen ? 'is-open' : ''}`}>
            {!letterOpen ? (
              <button className="envelope" onClick={() => setLetterOpen(true)} aria-label="Open your letter">
                <div className="envelope-back" />
                <div className="envelope-paper-peek"><span className="script">for you</span></div>
                <div className="envelope-flap" />
                <div className="envelope-front" />
                <div className="wax-seal"><Heart size={20} fill="currentColor" /></div>
                <span className="envelope-label">TO: {content.recipientName.toUpperCase()}</span>
                <span className="envelope-open-hint">tap to open</span>
              </button>
            ) : (
              <article className="letter-paper">
                <div className="letter-paper-top"><span className="script">just for you</span><Heart size={17} /></div>
                <p className="letter-date">{content.letterDate}</p>
                <h3>{content.letterTitle}</h3>
                <p className="letter-salutation">{content.letterSalutation}</p>
                {content.letterParagraphs.map((paragraph, index) => <p className="letter-body" key={index}>{paragraph}</p>)}
                <p className="letter-signoff">{content.letterSignOff}<br /><span className="script">{content.senderName}</span></p>
                <div className="letter-bottom"><span>♡</span><span>♡</span><span>♡</span></div>
                <button className="close-letter" onClick={() => setLetterOpen(false)}><ArrowLeft size={14} /> Fold it back up</button>
              </article>
            )}
          </div>
          {!letterOpen && <p className="envelope-caption">A small thing, with a lot of love inside.</p>}
        </section>

        <section className="memories-section section-wrap" id="memories">
          <div className="section-heading centered-heading">
            <span className="eyebrow">02 · LITTLE MOMENTS, KEPT HERE</span>
            <h2>Some of my <em>favourites.</em></h2>
            <p>{content.memoriesIntro}</p>
          </div>
          <div className="memory-grid">
            <figure className="memory-card memory-collage">
              <img
                src="/images/photo-booth-collage.webp"
                alt="A photo booth collage"
              />
              <figcaption>
                <span className="script">{content.photoBoothCaption}</span>
                <span className="memory-number">01</span>
              </figcaption>
            </figure>

            <figure className="memory-card memory-mirror">
              <img
                src="/images/WhatsApp%20Image%202026-12-15%20at%208.02.13%20PM.jpeg"
                alt="A mirror photo at a metro station"
              />
              <figcaption>
                <span className="script">{content.mirrorCaption}</span>
                <span className="memory-number">02</span>
              </figcaption>
            </figure>

            <figure className="memory-card">
              <img
                src="/images/WhatsApp Image 2026-12-15 at 8.02.1$ PM.jpeg"
                alt="A memory from December 15, 2026"
              />
              <figcaption>
                <span className="script">Kalighat ke bus mei 😝</span>
                <span className="memory-number">03</span>
              </figcaption>
            </figure>

            <figure className="memory-card memory-feature">
              <img src="/images/Show off.jpeg" alt="Me showing off a flex" />
              <figcaption>
                <span className="script">Enjoy (Bite kor)</span>
                <span className="memory-number">05</span>
              </figcaption>
            </figure>
          </div>
          <div className="video-memory">
            <div className="video-heading">
              <span className="eyebrow">A MOMENT IN MOTION</span>
              <h3>{content.videoTitle}</h3>
              <p>{content.videoCaption}</p>
            </div>
            <div className="video-frame">
              <iframe
                src={content.videoEmbedUrl}
                title="A video memory"
                allow="autoplay; fullscreen; picture-in-picture"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
            
          </div>
        </section>

        <section className="reply-section section-wrap" id="your-turn">
          <div className="reply-card">
            <div className="reply-decoration"><Mail size={30} /><span className="script">your words belong here</span></div>
            <div className="reply-copy">
              <span className="eyebrow">03 · NOW, YOUR TURN</span>
              <h2>{content.replyTitle}.</h2>
              <p>{content.replyIntro}</p>
              <p className="reply-small-note">It will be saved in our little archive, so we can come back to it.</p>
            </div>
            <form className="reply-form" onSubmit={submitReply}>
              <label htmlFor="reply-name">Your name</label>
              <input id="reply-name" value={replyName} onChange={(event) => setReplyName(event.target.value)} placeholder="What should I call you?" maxLength={80} />
              <label htmlFor="reply-message">Your letter</label>
              <textarea id="reply-message" value={replyText} onChange={(event) => setReplyText(event.target.value)} placeholder={content.replyPlaceholder} rows={7} maxLength={10000} required />
              <div className="form-footer">
                <span>{replyText.length.toLocaleString()} / 10,000</span>
                <button className="button button-dark" type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save my letter'} {saving ? <span className="spinner" /> : <Send size={15} />}
                </button>
              </div>
              {saved && <p className="form-success"><Check size={15} /> Your letter has been saved. Thank you for leaving me something to keep.</p>}
              {saveError && <p className="form-error">{saveError}</p>}
              {!firebaseReady && <p className="local-mode-note">Preview mode: this saves in this browser only. Connect Firebase before sharing the live website.</p>}
            </form>
          </div>
        </section>

        <footer className="footer">
          <div className="footer-heart"><Heart size={18} fill="currentColor" /></div>
          <p className="script">Here's to all the pages still unwritten.</p>
          <span>{content.senderName} · {content.year}</span>
          <button className="footer-archive" onClick={openArchive}><LockKeyhole size={13} /> Open our archive</button>
        </footer>
      </div>

      {archiveOpen && (
        <section className="archive-page" aria-labelledby="archive-title">
          <header className="archive-page-header">
            <button
              className="archive-page-back"
              onClick={() => {
                if (selectedArchiveLetter) setSelectedArchiveLetter(null);
                else closeArchive();
                window.scrollTo({ top: 0 });
              }}
            >
              <ArrowLeft size={16} /> {selectedArchiveLetter ? 'All letters' : 'Back to our page'}
            </button>
            <span className="archive-page-brand"><Heart size={15} fill="currentColor" /> A little place for us</span>
          </header>

          <div className="archive-page-content">
            <div className="archive-heading">
              <div className="archive-page-icon"><BookHeart size={24} /></div>
              <span className="eyebrow">A PRIVATE LITTLE COLLECTION</span>
              <h1 id="archive-title">{selectedArchiveLetter ? `A letter from ${selectedArchiveLetter.senderName}` : 'Our letters'}</h1>
            </div>

            {!firebaseReady && !selectedArchiveLetter && (
              <p className="archive-description">This is a local preview. Letters saved on this browser will appear here. Connect Firebase to share the archive across devices.</p>
            )}

            {firebaseReady && user && !selectedArchiveLetter && (
              <>
                <p className="archive-description">Signed in as {user.email}. These letters are visible only to the two accounts allowed in your Firestore rules.</p>
                <div className="archive-actions">
                  <button className="text-link" onClick={refreshArchive}>Refresh archive <ArrowRight size={14} /></button>
                  <button className="text-link" onClick={() => signOut(auth)}>Sign out</button>
                </div>
              </>
            )}

            {firebaseReady && !user && (
              <>
                <p className="archive-description">The archive is just for the two of you. Sign in with one of your invited accounts.</p>
                <form className="archive-login archive-login-card" onSubmit={loginToArchive}>
                  <label htmlFor="archive-email">Email</label>
                  <input id="archive-email" type="email" value={archiveEmail} onChange={(event) => setArchiveEmail(event.target.value)} autoComplete="username" required />
                  <label htmlFor="archive-password">Password</label>
                  <input id="archive-password" type="password" value={archivePassword} onChange={(event) => setArchivePassword(event.target.value)} autoComplete="current-password" required />
                  <button className="button button-dark" type="submit">Open our letters <ArrowRight size={15} /></button>
                </form>
              </>
            )}

            {archiveError && <p className="form-error archive-error" role="alert">{archiveError}</p>}
            {firebaseReady && user && archiveLoading && !selectedArchiveLetter && <p className="empty-archive">Opening your letters...</p>}
            {(!firebaseReady || user) && !archiveLoading && !archiveError && (
              selectedArchiveLetter ? (
                <article className="archive-letter-detail">
                  <div className="archive-letter-detail-meta">
                    <strong>{selectedArchiveLetter.senderName}</strong>
                    <time>{formatDate(selectedArchiveLetter.createdAt)}</time>
                  </div>
                  <p>{selectedArchiveLetter.message}</p>
                </article>
              ) : archiveEntries.length === 0 ? (
                <p className="empty-archive">No replies yet. The first one will appear here. ♡</p>
              ) : (
                <div className="archive-letters">
                  {archiveEntries.map((letter) => (
                    <button
                      className="archive-letter-preview"
                      key={letter.id}
                      onClick={() => openArchiveLetter(letter)}
                      aria-label={`Open letter from ${letter.senderName}, ${formatDate(letter.createdAt)}`}
                    >
                      <span className="archive-letter-preview-meta">
                        <strong>{letter.senderName}</strong>
                        <time>{formatDate(letter.createdAt)}</time>
                      </span>
                      <span className="archive-letter-preview-message">{getLetterPreview(letter.message)}</span>
                      <span className="archive-letter-preview-link">Read letter <ArrowRight size={14} /></span>
                    </button>
                  ))}
                </div>
              )
            )}
          </div>
        </section>
      )}
    </main>
  );
}

export default App;
