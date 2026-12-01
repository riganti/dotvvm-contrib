export default context => new CookieBar(context);

class CookieBar {

    constructor(context) {
        this.context = context;

        const container = context.elements[0].parentElement;
        this.popupElement = container.querySelector(".dotvvm-contrib-cookie-bar__pop-up");
        this.dialogElement = container.querySelector("#consentDialog");
        this.checkboxes = this.dialogElement.querySelectorAll("input[type=checkbox]");

        let hasSavedConsent = false;
        let hasMissingChoice = false;
        const consents = {};
        try {
            hasSavedConsent = !!window.localStorage.getItem("cookieconsent");
            for (const checkbox of this.checkboxes) {
                const key = checkbox.parentElement.dataset.key;
                const savedChoice = hasSavedConsent ? window.localStorage.getItem("cookieconsent__" + key) : null;
                if (savedChoice !== "granted" && savedChoice !== "denied") {
                    hasMissingChoice = true;
                }
                consents[key] = savedChoice === "granted"
                    ? "granted" : "denied";
            }
        } catch (error) {
            console.warn("CookieBar: saved consent could not be read; optional consent remains denied.", error);
            hasSavedConsent = false;
            for (const checkbox of this.checkboxes) {
                consents[checkbox.parentElement.dataset.key] = "denied";
            }
        }
        for (const checkbox of this.checkboxes) {
            this.setCheckbox(checkbox, consents[checkbox.parentElement.dataset.key] === "granted");
        }

        if ((!hasSavedConsent || hasMissingChoice) && !this.isPostponed()) {
            this.popupElement.classList.add("dotvvm-contrib-cookie-bar__pop-up--open");
        }
        if (hasSavedConsent) {
            gtag("consent", "update", consents);
        }

        for (const checkbox of this.checkboxes) {
            checkbox.addEventListener("click",
                () => this.setCheckbox(checkbox, checkbox.checked));
        }

        window.DotVVM = window.DotVVM || {};
        window.DotVVM.Contrib = window.DotVVM.Contrib || {};
        window.DotVVM.Contrib.CookieBar = window.DotVVM.Contrib.CookieBar ||
        {
            resetConsent: showCookieBar => {
                this.setPostponed(false);
                const consents = {};
                for (const checkbox of this.checkboxes) {
                    window.localStorage.setItem("cookieconsent__" + checkbox.parentElement.dataset.key, "denied");
                    consents[checkbox.parentElement.dataset.key] = "denied";
                    this.setCheckbox(checkbox, false);
                }
                gtag("consent", "update", consents);
                window.localStorage.removeItem("cookieconsent");

                if (showCookieBar) {
                    this.popupElement.classList.add("dotvvm-contrib-cookie-bar__pop-up--open");
                }
            },
            showSettings: () => {
                if (!this.dialogElement.open) {
                    this.openDialog();
                }
            }
        };

        this.dialogElement.addEventListener('cancel', () => {
            this.setDocumentOverflow('initial');
        });
    }

    acceptAll() {
        for (const checkbox of this.checkboxes) {
            this.setCheckbox(checkbox, true);
        }
        this.save();

        this.hidePopup();
    }

    hidePopup() {
        this.popupElement.classList.remove("dotvvm-contrib-cookie-bar__pop-up--open");
    }

    postpone() {
        this.setPostponed(true);
        this.hidePopup();
    }

    isPostponed() {
        try {
            return window.sessionStorage.getItem("cookieconsent_postponed") === "true";
        } catch (error) {
            console.warn("CookieBar: temporary dismissal could not be read.", error);
            return false;
        }
    }

    setPostponed(postponed) {
        try {
            if (postponed) {
                window.sessionStorage.setItem("cookieconsent_postponed", "true");
            } else {
                window.sessionStorage.removeItem("cookieconsent_postponed");
            }
        } catch (error) {
            console.warn("CookieBar: temporary dismissal could not be updated.", error);
        }
    }

    openDialog() {
        for (const checkbox of this.checkboxes) {
            const granted = window.localStorage.getItem("cookieconsent") &&
                window.localStorage.getItem("cookieconsent__" + checkbox.parentElement.dataset.key) === "granted";
            this.setCheckbox(checkbox, !!granted);
        }
        this.hidePopup();

        this.dialogElement.showModal();
        this.setDocumentOverflow('hidden');
    }

    disableAllUnnecessaryCookies() {
        for (const checkbox of this.checkboxes) {
            this.setCheckbox(checkbox, false);
        }
    }

    setCheckbox(checkbox, granted) {
        checkbox.checked = granted;
        checkbox.parentElement.classList.toggle("toggle-button--on", granted);
        checkbox.parentElement.title = granted
            ? checkbox.parentElement.dataset.titleTrue
            : checkbox.parentElement.dataset.titleFalse;
    }

    disableAllUnnecessaryCookiesAndSave() {
        this.disableAllUnnecessaryCookies();
        this.save();
        this.hidePopup();
    }

    deleteCookie(nameRegex) {
        const cookieNames = document.cookie
            .split(";")
            .map(x => x.trim())
            .map(x => x.split("=")[0])
            .filter(x => x.match(nameRegex));

        for (const name of cookieNames) {
            let domain = window.location.hostname;
            const domainParts = domain.split(".");
            for (let i = 0; i < domainParts.length - 1; i++) {
                document.cookie = name + `=; domain=${domain}; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
                domain = domain.slice(domainParts[i].length + 1);
            }

            document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
        }
    }

    saveAndCloseDialog() {
        this.save();

        this.dialogElement.close();
        this.setDocumentOverflow('initial');
    }

    save() {
        const consents = {};
        for (const checkbox of this.checkboxes) {
            const consentKey = checkbox.parentElement.dataset.key;
            const granted = checkbox.checked ? "granted" : "denied";
            window.localStorage.setItem("cookieconsent__" + consentKey, granted);
            consents[consentKey] = granted;

            const cookieNameRegexes = checkbox.parentElement.dataset.cookieNameRegexes;
            if (cookieNameRegexes && granted === "denied") {
                for (let name of cookieNameRegexes.split(",")) {
                    this.deleteCookie(name);
                }
            }
        }
        gtag("consent", "update", consents);

        window.localStorage.setItem("cookieconsent", true);
        this.setPostponed(false);
    }

    setDocumentOverflow(string) {
        document.querySelector('html').style.overflow = string;
    }
}
