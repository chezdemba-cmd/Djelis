import { useState } from "react";
import { LAUNCH_MODE } from "@/shared/config/launchMode";
import { CONTACT_EMAIL, SOCIAL_LINKS } from "@/shared/config/contact";
import { deleteMyAccount } from "@/modules/account/data";

export default function ProfileScreen({ isAuthenticated, isAdmin, onLogout, onChangeProfile, openAuthModal, onOpenAdmin, currentProfile }) {
  const [deleting, setDeleting] = useState(false);

  const handleDeleteAccount = async () => {
    if (!window.confirm("Êtes-vous sûr de vouloir supprimer définitivement votre compte et toutes vos données personnelles ? Cette action est irréversible.")) {
      return;
    }
    setDeleting(true);
    try {
      await deleteMyAccount();
      onLogout && onLogout();
    } catch (err) {
      alert(err.message || "La suppression du compte a échoué. Réessayez plus tard.");
      setDeleting(false);
    }
  };

  return (
    <div id="page-profile" className="app-page active" style={{ width: "100%", height: "100%" }}>
      <div className="profile-container">
        
        {!isAuthenticated ? (
          <div className="profile-subpage active" id="profile-subpage-unauth">
            <div className="profile-header-card">
              <div className="profile-logo-large">
                <img src="/assets/logo.png" alt="Djeli&apos;S Logo" className="profile-logo-img-large" />
              </div>
              <h2 className="profile-name">Djeli&apos;S</h2>
              <p className="profile-email">Rejoignez Djeli&apos;S pour profiter de l&apos;expérience</p>
              <button className="modal-action-btn tv-focusable" style={{ marginTop: "14px" }} onClick={openAuthModal}>
                Créer mon compte / Se connecter
              </button>
            </div>
          </div>
        ) : (
          <div className="profile-subpage active" id="profile-subpage-home">
            <div className="profile-header-card">
              <div className="profile-avatar-large" style={{ backgroundColor: currentProfile?.color || '#ffb300', display: 'flex', justifyContent: 'center', alignItems: 'center', borderRadius: '50%' }}>
                <span style={{ fontSize: '48px', lineHeight: '1' }}>{currentProfile?.avatar || '😎'}</span>
              </div>
              <h2 className="profile-name" id="user-display-name">{currentProfile?.name || 'Mon profil'}</h2>
              <p className="profile-email" id="user-display-email">{currentProfile?.role === 'Kids' ? 'Profil Enfant' : 'Profil Principal'}</p>
              <span className="profile-status-badge" id="user-display-status">
                {LAUNCH_MODE ? "Accès gratuit — DjeliSon" : "Mon compte Djeli’S"}
              </span>
            </div>

            {!LAUNCH_MODE && (
              <div className="profile-plans-hover-card tv-focusable" id="profile-abonnements-banner" onClick={openAuthModal}>
                <div className="hover-card-content">
                  <span className="material-icons-round">stars</span>
                  <div>
                    <h4>Gérer mon Abonnement</h4>
                    <p>Modifier l&apos;offre, facturation et reçus</p>
                  </div>
                </div>
                <span className="material-icons-round">chevron_right</span>
              </div>
            )}

            <div className="profile-actions-list">
              <button type="button" className="profile-action-item tv-focusable" onClick={onChangeProfile}>
                <span className="material-icons-round" aria-hidden="true">people</span>
                <span>Changer ou gérer les profils</span>
              </button>

              {/* Lien vers l'Espace Admin — réservé aux comptes ADMIN/SUPERADMIN */}
              {isAdmin && (
                <div className="profile-action-item tv-focusable" style={{ color: '#ffb300' }} onClick={onOpenAdmin}>
                  <span className="material-icons-round">admin_panel_settings</span> Espace Administrateur
                </div>
              )}

              <a className="profile-action-item tv-focusable" href={`mailto:${CONTACT_EMAIL}`}>
                <span className="material-icons-round" aria-hidden="true">help_outline</span>
                <span>Contacter l’assistance</span>
              </a>
              {SOCIAL_LINKS.map(({ name, url }) => (
                <a key={name} href={url} target="_blank" rel="noopener" className="profile-action-item tv-focusable" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <span className="material-icons-round" aria-hidden="true">public</span>
                  <span>Djeli’S sur {name}</span>
                  <span className="material-icons-round arrow" aria-hidden="true">open_in_new</span>
                </a>
              ))}
              {!LAUNCH_MODE && (
                <div className="profile-action-item profile-plans-btn tv-focusable" onClick={openAuthModal}>
                  <span className="material-icons-round">account_balance_wallet</span>
                  <span>Abonnements & Tarifs</span>
                  <span className="material-icons-round arrow">chevron_right</span>
                </div>
              )}

              {/* Liens légaux indispensables pour la publication sur les stores */}
              <a href="/privacy" className="profile-action-item tv-focusable" style={{ textDecoration: 'none', color: 'inherit' }}>
                <span className="material-icons-round">policy</span>
                <span>Politique de Confidentialité</span>
                <span className="material-icons-round arrow">chevron_right</span>
              </a>

              <a href="/terms" className="profile-action-item tv-focusable" style={{ textDecoration: 'none', color: 'inherit' }}>
                <span className="material-icons-round">description</span>
                <span>Conditions Générales (CGU)</span>
                <span className="material-icons-round arrow">chevron_right</span>
              </a>

              <button type="button" disabled={deleting} className="profile-action-item tv-focusable" style={{ color: "#ff8a80" }} onClick={handleDeleteAccount}>
                <span className="material-icons-round">delete_forever</span>
                <span>{deleting ? "Suppression en cours…" : "Supprimer mon compte"}</span>
                <span className="material-icons-round arrow">chevron_right</span>
              </button>

              <button type="button" className="profile-action-item tv-focusable" onClick={onLogout}>
                <span className="material-icons-round">logout</span>
                <span>Se déconnecter</span>
                <span className="material-icons-round arrow">chevron_right</span>
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
