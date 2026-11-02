export function homePathFor(role) {
    switch (role) {
        case 'admin':
            return '/admin';
        case 'agent':
            return '/agent';
        default:
            return '/citizen';
    }
}