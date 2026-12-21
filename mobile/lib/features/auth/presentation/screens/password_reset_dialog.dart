import 'package:flutter/material.dart';
import '../../../../core/errors/app_exception.dart';

class PasswordResetDialog extends StatefulWidget {
  const PasswordResetDialog({
    super.key,
    required this.initialEmail,
    required this.request,
  });

  final String initialEmail;
  final Future<void> Function(String) request;

  @override
  State<PasswordResetDialog> createState() => _PasswordResetDialogState();
}

class _PasswordResetDialogState extends State<PasswordResetDialog> {
  late final _email = TextEditingController(text: widget.initialEmail);
  final _form = GlobalKey<FormState>();
  bool _sending = false;
  bool _done = false;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_sending || _done || !_form.currentState!.validate()) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await widget.request(_email.text.trim());
      if (mounted) setState(() => _done = true);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = switch (error) {
          AppException(statusCode: 429) =>
            'Trop de demandes. Réessayez dans cinq minutes.',
          AppException(statusCode: 400) => 'Vérifiez votre adresse e-mail.',
          NetworkException() => 'Vérifiez votre connexion et réessayez.',
          _ => 'Service indisponible. Réessayez plus tard.',
        };
      });
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
        scrollable: true,
        title: const Text('Mot de passe oublié ?'),
        content: _done
            ? const Text(
                'Si un compte correspond à cette adresse, vous recevrez un lien valable une heure. Pensez à vérifier vos courriers indésirables.')
            : Form(
                key: _form,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    TextFormField(
                      controller: _email,
                      enabled: !_sending,
                      keyboardType: TextInputType.emailAddress,
                      autofillHints: const [AutofillHints.email],
                      onFieldSubmitted: (_) => _submit(),
                      decoration:
                          const InputDecoration(labelText: 'Adresse e-mail'),
                      validator: (value) {
                        final email = value?.trim() ?? '';
                        if (email.length > 254 ||
                            !RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')
                                .hasMatch(email)) {
                          return 'Vérifiez votre adresse e-mail.';
                        }
                        return null;
                      },
                    ),
                    if (_error != null)
                      Text(_error!,
                          style: TextStyle(
                              color: Theme.of(context).colorScheme.error)),
                  ],
                ),
              ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(_done ? 'Fermer' : 'Annuler'),
          ),
          if (!_done)
            FilledButton(
              onPressed: _sending ? null : _submit,
              child: Text(_sending ? 'Envoi en cours…' : 'Recevoir le lien'),
            ),
        ],
      );
}
