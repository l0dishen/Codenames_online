function getAccessToken() {
    const params = new URLSearchParams(
        window.location.hash.slice(1)
    );

    const token = params.get("token");

    const storageKey = `accessToken:${window.location.pathname}`;

    if (token) {
        localStorage.setItem(storageKey, token);

        history.replaceState(
            null,
            "",
            window.location.pathname
        );

        return token;
    }

    return localStorage.getItem(storageKey) ||
        prompt("Enter access token:");
}